import { readPrompt } from "@/lib/prompt-store";
import { NextRequest, NextResponse } from "next/server";
import { createPublicClient, requireWorkspaceUser } from "@/lib/supabase/server";
import { generateOmnichannelPack, resolveOpenAiClient, slugifyPt, translateEditorialArticle } from "@/lib/openai";
import { blogPublicationError, refreshPublishedBlog } from "@/lib/blog-publication";
import { getPtCanonicalPath, publicBlogSlugs } from "@/lib/blog-slugs";
import { KLAUS_ROLE } from "@/lib/target-organization";
import { analyzeArticleSeo } from "@/lib/seo-analyzer";
import { findDuplicateBlogPost } from "@/lib/editorial-guardrails";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await requireWorkspaceUser();
    if (auth.errorResponse) return auth.errorResponse;
    const { supabase } = auth;

    const [itemsRes, postsRes, aiCfg] = await Promise.all([
      supabase.from("editorial_items").select("*").order("scheduled_date", { ascending: true }),
      supabase
        .from("blog_posts")
        .select(
          "id, slug, en_slug, es_slug, canonical_path, wp_post_id, title, question_headline, direct_answer, pillar, category, featured_image_url, featured_image_alt, focus_keyword, seo_title, seo_description, seo_score, readability_score, seo_grade, seo_checks_json, word_count, reading_time_min, status, technical_reviewed, youtube_embed_url, author_name, published_at, updated_at, source_url"
        )
        .order("published_at", { ascending: false, nullsFirst: false })
        .order("id", { ascending: false }),
      resolveOpenAiClient(supabase),
    ]);

    if (itemsRes.error || postsRes.error) {
      return NextResponse.json({ error: itemsRes.error?.message || postsRes.error?.message }, { status: 500 });
    }

    const posts = postsRes.data ?? [];
    const publicIds = new Set(posts.filter(post => post.status === "published").map(post => post.id));
    const items = (itemsRes.data ?? []).map(item => {
      if (item.approval_status !== "Publicado" || publicIds.has(item.blog_post_id)) return item;
      return { ...item, approval_status: item.approved_at ? "Aprovado" : "Em Revisão Técnica" };
    });
    return NextResponse.json({
      items,
      posts,
      aiConfigured: Boolean(aiCfg.client),
      aiModel: aiCfg.model,
    });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireWorkspaceUser();
    if (auth.errorResponse) return auth.errorResponse;
    const { supabase } = auth;

    const body = (await req.json()) as Record<string, unknown>;
    const action = String(body.action || "update");
    const now = new Date().toISOString();

    if (action === "create") {
      const topic = String(body.topic || "").trim();
      if (!topic) return NextResponse.json({ error: "Assunto/tema obrigatório" }, { status: 400 });
      const sched = String(body.scheduled_date || now.slice(0, 10));
      const d = new Date(`${sched}T12:00:00Z`);
      const dayLabel = `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
      const weekdays = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
      const weekday = String(body.weekday || weekdays[d.getUTCDay()] || "seg");

      const { data, error } = await supabase
        .from("editorial_items")
        .insert({
          scheduled_date: sched,
          day_label: dayLabel,
          weekday,
          format: String(body.format || "News"),
          topic,
          video_plan: String(body.video_plan || "Short"),
          approval_status: "Ideia",
          technical_reviewed: false,
          utm_campaign: `blog_${sched.replace(/-/g, "")}_${slugifyPt(topic).slice(0, 24)}`,
          notes: body.notes ? String(body.notes) : "Pauta semanal adicionada no workspace.",
          updated_at: now,
        })
        .select("*")
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true, item: data }, { status: 201 });
    }

    if (action === "generate_ai") {
      const itemId = Number(body.id);
      const { data: item } = await supabase.from("editorial_items").select("*").eq("id", itemId).maybeSingle();
      if (!item) return NextResponse.json({ error: "Item editorial não encontrado" }, { status: 404 });

      const { data: linkedPost, error: linkedError } = item.blog_post_id
        ? await supabase.from("blog_posts").select("*").eq("id", item.blog_post_id).maybeSingle()
        : { data: null, error: null };
      if (linkedError) return NextResponse.json({ error: linkedError.message }, { status: 500 });
      if (linkedPost?.status === "published") {
        return NextResponse.json({ error: "Edite o artigo publicado na aba de SEO." }, { status: 409 });
      }

      if (!body.force && !linkedPost) {
        const dup = await findDuplicateBlogPost(supabase, String(item.topic), slugifyPt(String(item.topic)));
        if (dup.duplicate) {
          return NextResponse.json(
            { error: `${dup.reason} Atualize o guia existente em vez de duplicar o tema.` },
            { status: 409 }
          );
        }
      }

      const ai = await resolveOpenAiClient(supabase);
      if (!ai.client) {
        return NextResponse.json(
          {
            error: "Chave OpenAI API não configurada. Clique em 'Configurar IA' no topo para ativar a geração com OpenAI.",
            aiRequired: true,
          },
          { status: 400 }
        );
      }

      const generated = await generateOmnichannelPack({
        openai: ai.client,
        model: ai.model,
        topic: String(item.topic),
        format: String(item.format),
        videoPlan: String(item.video_plan),
        scheduledDate: String(item.scheduled_date),
        extraInstructions: body.instructions ? String(body.instructions) : undefined,
        promptInstructions: await readPrompt(supabase, "editorial"),
      });

      // Use the linked draft's slug on retries, so an approved draft keeps its URL.
      const slug = linkedPost?.slug || slugifyPt(String(item.topic)) || `artigo-${item.id}`;
      const pillar =
        item.format === "News" ? "news" : item.format === "Institucional" ? "institutional" : "faq_service";
      const genTitle = String(generated.question_headline || item.topic);
      const genDirect = String(generated.direct_answer || "");
      const genMd = String(generated.content_markdown || "");
      const genFaq = Array.isArray(generated.faq_schema) ? generated.faq_schema : [];
      const genSeoTitle = String(generated.seo_title || item.topic).trim();
      const genSeoDesc = String(generated.seo_description || genDirect).trim();
      const source = {
        title: genTitle,
        direct_answer: genDirect,
        seo_title: genSeoTitle,
        seo_description: genSeoDesc,
        content_markdown: genMd,
        faq_schema_json: genFaq,
      };
      const openai = ai.client;
      const [en, es] = await Promise.all(
        (["en", "es"] as const).map(locale => translateEditorialArticle({ openai, model: ai.model, locale, source }))
      );

      const fallbackCovers: Record<string, string> = {
        news: "https://vjusbszsrfigogalwdbg.supabase.co/storage/v1/object/public/blog-media/unsplash/transferencia-de-executivo-estrangeiro-para-o-brasil.jpg",
        institutional:
          "https://vjusbszsrfigogalwdbg.supabase.co/storage/v1/object/public/blog-media/unsplash/como-funciona-o-ponto-unico.jpg",
        faq_service:
          "https://vjusbszsrfigogalwdbg.supabase.co/storage/v1/object/public/blog-media/unsplash/autorizacao-residencia-trabalho-brasil.jpg",
      };
      const featuredImageUrl =
        linkedPost?.featured_image_url || fallbackCovers[pillar] || fallbackCovers.faq_service;
      const featuredImageAlt =
        linkedPost?.featured_image_alt || `${genTitle} — Target Relocation`;

      const seoRes = analyzeArticleSeo({
        slug,
        title: genTitle,
        question_headline: genTitle,
        seo_title: genSeoTitle,
        seo_description: genSeoDesc,
        direct_answer: genDirect,
        content_markdown: genMd,
        featured_image_url: featuredImageUrl,
        featured_image_alt: featuredImageAlt,
        faq_schema_json: genFaq,
        author_name: "Klaus Duailibi",
      });

      const postFields = {
        ...source,
        slug,
        canonical_path: linkedPost?.canonical_path || `/blog/${slug}`,
        question_headline: genTitle,
        content_html: null,
        en_slug: linkedPost?.en_slug || en.slug,
        es_slug: linkedPost?.es_slug || es.slug,
        translations_json: {
          ...(linkedPost?.translations_json ?? {}),
          en: { ...en, slug: linkedPost?.en_slug || en.slug },
          es: { ...es, slug: linkedPost?.es_slug || es.slug },
        },
        pillar,
        category: linkedPost?.category || (pillar === "news" ? "Notícias MTE/DOU" : pillar === "institutional" ? "Institucional & Cases" : "Guias Técnicos GEO"),
        featured_image_url: featuredImageUrl,
        featured_image_alt: featuredImageAlt,
        author_name: "Klaus Duailibi",
        author_role: KLAUS_ROLE,
        status: "ready_for_approval",
        technical_reviewed: false,
        scheduled_date: item.scheduled_date,
        utm_campaign: item.utm_campaign || `blog_${slug.slice(0, 24)}`,
        focus_keyword: seoRes.focusKeyword,
        word_count: seoRes.wordCount,
        reading_time_min: seoRes.readingTimeMin,
        seo_score: seoRes.seoScore,
        readability_score: seoRes.readabilityScore,
        seo_grade: seoRes.seoGrade,
        seo_checks_json: seoRes.checks,
        updated_at: new Date().toISOString(),
      };

      const table = supabase.from("blog_posts");
      const save = linkedPost
        ? table.update(postFields).eq("id", linkedPost.id).neq("status", "published")
        : table.insert(postFields);
      const { data: blogPost, error: blogErr } = await save.select("*").single();
      if (blogErr) {
        return NextResponse.json({ error: blogErr.message }, { status: blogErr.code === "23505" ? 409 : 500 });
      }

      const { data: updatedItem, error: upErr } = await supabase
        .from("editorial_items")
        .update({
          blog_post_id: blogPost?.id ?? null,
          approval_status: "Para Aprovar",
          technical_reviewed: false,
          approved_at: null,
          approved_by: null,
          linkedin_klaus_post: String(generated.linkedin_klaus_post || ""),
          linkedin_first_comment: String(generated.linkedin_first_comment || ""),
          linkedin_target_repost: String(generated.linkedin_target_repost || ""),
          carousel_slides_json: Array.isArray(generated.carousel_slides) ? generated.carousel_slides : [],
          instagram_caption: String(generated.instagram_caption || ""),
          instagram_stories_json: Array.isArray(generated.instagram_stories) ? generated.instagram_stories : [],
          heygen_script: String(generated.heygen_script || ""),
          reels_shorts_cuts_json: Array.isArray(generated.reels_shorts_cuts) ? generated.reels_shorts_cuts : [],
          youtube_metadata_json:
            generated.youtube_metadata && typeof generated.youtube_metadata === "object"
              ? generated.youtube_metadata
              : {},
          sdr_call_angle: String(generated.sdr_call_angle || ""),
          updated_at: now,
        })
        .eq("id", itemId)
        .select("*")
        .single();

      if (upErr) return NextResponse.json({ error: upErr.message }, { status: 500 });
      return NextResponse.json({
        success: true,
        item: updatedItem,
        post: blogPost,
        publicationIssue: blogPublicationError(blogPost, seoRes.wordCount),
      });
    }

    if (action === "approve") {
      const itemId = Number(body.id);
      const { data: item } = await supabase.from("editorial_items").select("*").eq("id", itemId).maybeSingle();
      if (!item) return NextResponse.json({ error: "Pauta não encontrada" }, { status: 404 });

      const { data: updated, error } = await supabase
        .from("editorial_items")
        .update({
          approval_status: "Aprovado",
          technical_reviewed: true,
          approved_by: auth.member.full_name,
          approved_at: now,
          updated_at: now,
        })
        .eq("id", itemId)
        .select("*")
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      if (item.blog_post_id) {
        await supabase
          .from("blog_posts")
          .update({ status: "approved", technical_reviewed: true, updated_at: now })
          .eq("id", item.blog_post_id)
          .neq("status", "published");
      }
      return NextResponse.json({ success: true, item: updated });
    }

    if (action === "approve_batch") {
      const { data: pending } = await supabase
        .from("editorial_items")
        .select("id, blog_post_id")
        .in("approval_status", ["Para Aprovar", "Em Revisão Técnica"]);
      const ids = (pending || []).map((x) => x.id);
      if (ids.length > 0) {
        await supabase
          .from("editorial_items")
          .update({
            approval_status: "Aprovado",
            technical_reviewed: true,
            approved_by: auth.member.full_name,
            approved_at: now,
            updated_at: now,
          })
          .in("id", ids);

        const postIds = (pending || []).map((x) => x.blog_post_id).filter(Boolean);
        if (postIds.length > 0) {
          await supabase
            .from("blog_posts")
            .update({ status: "approved", technical_reviewed: true, updated_at: now })
            .in("id", postIds)
            .neq("status", "published");
        }
      }
      return NextResponse.json({ success: true, approvedCount: ids.length });
    }

    if (action === "publish") {
      const itemId = Number(body.id);
      const { data: item, error: itemError } = await supabase
        .from("editorial_items").select("*").eq("id", itemId).maybeSingle();
      if (itemError) return NextResponse.json({ error: itemError.message }, { status: 500 });
      if (!item) return NextResponse.json({ error: "Pauta não encontrada." }, { status: 404 });
      if (!item.blog_post_id) {
        return NextResponse.json({ error: "Gere ou vincule um artigo a esta pauta antes de publicar." }, { status: 409 });
      }
      if (!["Aprovado", "Publicado"].includes(item.approval_status)) {
        return NextResponse.json({ error: "A pauta precisa de aprovação humana antes da publicação." }, { status: 400 });
      }

      const { data: post, error: postError } = await supabase.from("blog_posts")
        .select("*").eq("id", item.blog_post_id).maybeSingle();
      if (postError) return NextResponse.json({ error: postError.message }, { status: 500 });
      if (!post) return NextResponse.json({ error: "Artigo vinculado à pauta não encontrado." }, { status: 404 });

      if (post.status !== "published") {
        if (!item.approved_at || !item.technical_reviewed) {
          return NextResponse.json({ error: "Aprove a pauta e confirme a revisão técnica antes de publicar." }, { status: 400 });
        }
        const seo = analyzeArticleSeo(post);
        const issue = blogPublicationError(post, seo.wordCount);
        if (issue) return NextResponse.json({ error: issue }, { status: 400 });

        let write = supabase.from("blog_posts")
          .update({ status: "published", technical_reviewed: true, published_at: now, updated_at: now })
          .eq("id", post.id).eq("status", post.status);
        write = post.updated_at == null ? write.is("updated_at", null) : write.eq("updated_at", post.updated_at);
        const { data: published, error: writeError } = await write.select("id, status").maybeSingle();
        if (writeError) return NextResponse.json({ error: writeError.message }, { status: 500 });
        if (published?.status !== "published") return NextResponse.json({ error: "O artigo mudou durante a publicação. Recarregue e tente novamente." }, { status: 409 });
      }

      refreshPublishedBlog();
      const { data: visible, error: publicError } = await createPublicClient()
        .from("blog_posts").select("id").eq("id", post.id).eq("status", "published").maybeSingle();
      if (publicError || !visible) {
        return NextResponse.json({
          error: "O artigo foi salvo, mas o site ainda não confirmou que ele está público. Tente novamente.",
        }, { status: publicError ? 503 : 409 });
      }

      const { data: updated, error } = await supabase
        .from("editorial_items")
        .update({ approval_status: "Publicado", updated_at: now })
        .eq("id", itemId)
        .eq("blog_post_id", post.id)
        .in("approval_status", ["Aprovado", "Publicado"])
        .select("*")
        .maybeSingle();
      if (error || !updated) {
        return NextResponse.json({
          error: "O artigo está no blog. Recarregue a pauta e tente sincronizar o status.",
        }, { status: error ? 500 : 409 });
      }
      return NextResponse.json({ success: true, item: updated, href: getPtCanonicalPath(publicBlogSlugs(post)) });
    }

    // Generic field update (linkedin post, heygen script, technical_reviewed, youtube embed back to blog)
    const itemId = Number(body.id);
    const updates: Record<string, unknown> = { updated_at: now };
    for (const key of [
      "approval_status",
      "technical_reviewed",
      "linkedin_klaus_post",
      "linkedin_first_comment",
      "linkedin_target_repost",
      "instagram_caption",
      "heygen_script",
      "sdr_call_angle",
      "notes",
      "published_channels_json",
    ]) {
      if (body[key] !== undefined) updates[key] = body[key];
    }

    const { data: updated, error } = await supabase
      .from("editorial_items")
      .update(updates)
      .eq("id", itemId)
      .select("*")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    if (body.youtube_embed_url !== undefined && updated?.blog_post_id) {
      const { error: blogError } = await supabase
        .from("blog_posts")
        .update({ youtube_embed_url: body.youtube_embed_url ? String(body.youtube_embed_url) : null, updated_at: now })
        .eq("id", updated.blog_post_id);
      if (blogError) return NextResponse.json({ error: blogError.message }, { status: 500 });
      refreshPublishedBlog();
    }

    return NextResponse.json({ success: true, item: updated });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}

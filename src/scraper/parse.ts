import { load } from "cheerio";
import type { Shot } from "../types";
import { normalizeShot } from "./normalize";

export const shotSelector = ".shot2-item, .shot-thumbnail";

/** Parse either the HTTP listing or the rendered card fragments from Chromium. */
export function parseShots(html: string): Shot[] {
  const $ = load(html);
  const shots: Shot[] = [];

  $(shotSelector).each((_, element) => {
    const card = $(element);
    const img = card.find(".shot2-item-thumbnail__media img, figure img").first();
    const rawImg = ["src", "data-src", "srcset", "data-srcset"]
      .map((name) => img.attr(name)?.trim())
      .find((value) => value && !/^data:/i.test(value));
    // Lazy shot2 thumbnails use a size template; match the eager listing width.
    const thumbnail = rawImg?.split(/[\s&]/)[0]?.replace("resize={width}x{height}", "resize=420x");
    const media = card.find("drb-thumbnail[hover-media-type='video']");
    const text = (selector: string): string => card.find(selector).first().text().trim();
    const href = (selector: string): string | undefined => card.find(selector).first().attr("href");

    const shot = normalizeShot({
      id: card.attr("data-shot-item") || card.attr("data-id") || card.attr("data-thumbnail-id"),
      img: thumbnail || null,
      video: media.attr("hover-media-src-large") || media.attr("hover-media-src") ||
        card.find(".video").attr("data-video-teaser-large") || null,
      url: href(".shot2-item-thumbnail__link, .dribbble-link"),
      likes: text("[data-shot-like-count]") || text(".js-shot-likes-count"),
      comments: text(".js-shot-comments-count"),
      viewsString: text(".shot2-item-stats > div.shot2-item-stats__item, .js-shot-views-count"),
      title: text(".shot2-item-thumbnail__title, .shot-title"),
      author: {
        name: text(".shot2-item-details__user-name, .user-information .display-name"),
        url: href(".shot2-item-details__user-container a[rel~=contact], .user-information .url"),
      },
    });
    if (shot) shots.push(shot);
  });
  return shots;
}

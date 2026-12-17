import type { MalahfaView } from '../types';

export const STRICT_GOOGLE_FLOW_AGENT_PROMPT = `Attached is ONE real Sahrawi Malahfa photo (my exact fabric source). Output 4 SEPARATE portrait/vertical studio images (NO collage, NO 16:9 widescreen) displaying THIS EXACT Malahfa fabric in 4 simple clean studio poses.

ABSOLUTE STRICTNESS RULES — KEEP THE FABRIC 100% AS-IS:
1. ZERO INVENTIONS OR EXTRAS: Do NOT add, invent, or alter ANYTHING! NO extra folds, NO flipped napkin corners, NO machine-stitched seams or sewn hems, NO invented border lines, NO added decorations or motifs, and NO unprinted blank edges.
2. EXACT SAME MATERIAL & PATTERN: Keep 100% of the exact original fabric weave, true material weight (sheerness, luster/matte texture, thickness), exact color shades, and exact pattern distribution across the entire cloth unchanged—simply display that identical raw unstitched fabric in the 4 poses below.
3. LOCKED SCENE & AGENT RULE: In EVERY one of the 4 separate image calls, pass the attached photo as reference and repeat the exact fabric colors, pattern, and unstitched raw cloth rule. Lock Images 2, 3, and 4 onto the EXACT SAME seamless warm alabaster-cream studio backdrop (#FAF6F0) with zero wooden tables, zero room walls, and zero props.

Generate 4 SEPARATE clean images:
1. "في الخزانة" (9:16 vertical full-bleed strip): Straight-on edge-to-edge macro view of THIS EXACT untouched Malahfa fabric hanging straight and flat from a thin brushed-brass rod at the top 5% edge, filling 100% of the frame width with pure fabric and zero side margins.
2. "مفرود" (4:5 portrait): Seamless #FAF6F0 studio backdrop. Simple unfolded vertical hang (~82% height, ~66% width) on one sleek horizontal brushed-brass rod near the top, smooth natural drape down to a clean raw unstitched edge.
3. "مطوي" (4:5 portrait): IDENTICAL #FAF6F0 studio backdrop. Simple clean flat rectangular boutique fold (~68% width) showing smooth natural layers with zero flipped corners, zero stitching, and soft contact shadow on #FAF6F0.
4. "ملفوف" (4:5 portrait): IDENTICAL #FAF6F0 studio backdrop. Simple sculptural ghost-mannequin Sahrawi Malahfa wrap (head cover, shoulder wrap, vertical drape to hem, zero visible body/face, zero sewn seams).`;

export const UNIFIED_GOOGLE_FLOW_AGENT_PROMPT = STRICT_GOOGLE_FLOW_AGENT_PROMPT;

export interface PromptInput {
  name: string;
  fabricSubtype: string;
  description: string;
}

export function buildGoogleFlowBatchPrompt(input: PromptInput): string {
  const title = input.name.trim() || 'Luxury Sahrawi Malahfa';
  const subtype = input.fabricSubtype.trim() || 'Authentic lightweight Gaz cotton';
  const notes = input.description.trim() || '4.5 meters, soft airy drape, crisp border weave';

  return `You are a luxury textile e-commerce studio photographer preparing a 4-image product set for a Sahrawi Malahfa digital wardrobe ("خزانة الملاحف").
Product: ${title}
Fabric subtype: ${subtype}
Details: ${notes}

Keep the EXACT same fabric pattern, colors, border embroidery, and woven thread texture consistent across ALL 4 images derived from the attached reference photo. Warm boutique spotlight lighting, 8k ultra-crisp fabric macro realism, no people, no text, no watermarks.

Generate 4 separate images in sequence:
1. [WARDROBE STRIP - 1:3 vertical]: Straight front-on close shot of the Malahfa neatly folded vertically into a narrow flat strip hanging over a brushed-brass horizontal rod, showing subtle realistic vertical cloth folds, soft top wrap shadow, and the decorative bottom hem border cleanly aligned at the lower edge. Deep dark walnut wood recessed shadow behind.
2. [UNFOLDED ON ROD - 4:5 vertical]: Wide luxury studio showcase of the same Malahfa hanging unfolded across a cylindrical brushed-brass rod inside a dark vertical-grain walnut wood alcove with warm concealed overhead cove lighting. Soft natural vertical pleats, ultra-sharp visible woven cotton/gaz threads, full motif and embroidered hem prominently displayed.
3. [FOLDED STACK - 4:5 vertical]: The exact same Malahfa neatly boutique-folded into a crisp triple-layered rectangular stack resting flat on a dark walnut wood shelf under warm soft directional side lighting, showcasing the layered fabric edges and highlighting the finest motif and hem embroidery on the top face.
4. [WRAPPED / DRAPED - 4:5 vertical]: Artistic sculptural S-curve draped composition of the exact same 4.5-meter Malahfa flowing gracefully diagonally across a warm dark walnut studio backdrop, softly gathered at the upper corner to reveal the airy translucent lightness, fluid pleats, and full decorative border sweep.`;
}

export function buildSingleViewPrompt(view: MalahfaView, input: PromptInput): string {
  const title = input.name.trim() || 'Sahrawi Malahfa';
  const subtype = input.fabricSubtype.trim() || 'Authentic Gaz cotton';
  const base = `Using the exact fabric pattern, colors, weave texture, and border embroidery from the attached photo of "${title}" (${subtype}). Warm luxury boutique lighting, photorealistic, no text, no watermark, no mannequin.`;

  switch (view) {
    case 'strip':
      return `${base} Aspect ratio 1:3 vertical. Straight front-on view of the fabric folded into a narrow vertical strip hanging neatly over a brushed-brass closet rod, top wrap shadow, subtle soft cloth folds, embroidered hem aligned straight at the bottom, dark walnut wood background.`;
    case 'unfolded':
      return `${base} Aspect ratio 4:5 vertical. Wide centered shot of the Malahfa hanging unfolded over a brushed-brass cylindrical rod mounted inside a recessed dark walnut wood cabinet with warm soft top cove light, gentle vertical pleats, crisp visible fabric weave and border detail.`;
    case 'folded':
      return `${base} Aspect ratio 4:5 vertical. High-angle boutique studio shot of the Malahfa folded into a neat crisp multi-layer rectangular stack on dark walnut wood, highlighting the folded edge thickness, soft shadows, and central pattern/embroidery.`;
    case 'wrapped':
      return `${base} Aspect ratio 4:5 vertical. Sculptural editorial drape of the 4.5-meter Malahfa gracefully gathered and cascading diagonally across a dark walnut wood background, showcasing fluid airy movement, soft folds, and the decorated hem border.`;
  }
}

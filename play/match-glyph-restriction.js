export const QUICK_MATCH_GLYPH_MESSAGE='「疇」はフリーマッチ・ランクマッチで使用できません。';
export const QUICK_MATCH_OPPONENT_GLYPH_MESSAGE='相手の文字はフリーマッチで使用できません。もう一度お試しください。';

export function isQuickMatchGlyphRestricted(glyph){
 return typeof glyph==='string'&&glyph.normalize('NFKC')==='疇';
}

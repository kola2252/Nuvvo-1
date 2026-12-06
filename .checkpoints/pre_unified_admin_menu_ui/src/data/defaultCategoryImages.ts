import catAllImg from '../assets/images/cat_all_feast_1796489146365.jpg';
import catBiryaniImg from '../assets/images/cat_biryani_1796489147343.jpg';
import catStartersImg from '../assets/images/cat_starters_1796489147109.jpg';
import catFastFoodImg from '../assets/images/cat_fastfood_1796489147492.jpg';
import catDessertsImg from '../assets/images/cat_desserts_1796489148776.jpg';
import catBeveragesImg from '../assets/images/cat_beverages_1796489148906.jpg';

export const STUDIO_CATEGORY_IMAGES: Record<string, string> = {
  all: catAllImg,
  biryani: catBiryaniImg,
  starters: catStartersImg,
  'fast food': catFastFoodImg,
  thali: catAllImg,
  desserts: catDessertsImg,
  beverages: catBeveragesImg
};

/**
 * Resolves high-resolution bundled studio category image for common Nuvvo food categories.
 * Works offline inside Android APKs as well as desktop & mobile browsers.
 */
export function getDefaultCategoryImage(categoryName: string): string | null {
  const key = String(categoryName || '').trim().toLowerCase();
  if (!key) return null;
  if (STUDIO_CATEGORY_IMAGES[key]) {
    return STUDIO_CATEGORY_IMAGES[key];
  }
  if (key.includes('biryani') || key.includes('mandi') || key.includes('pulao') || key.includes('rice')) {
    return catBiryaniImg;
  }
  if (key.includes('starter') || key.includes('tandoori') || key.includes('kebab') || key.includes('fry') || key.includes('seafood')) {
    return catStartersImg;
  }
  if (key.includes('fast') || key.includes('burger') || key.includes('pizza') || key.includes('snack') || key.includes('sandwich') || key.includes('roll')) {
    return catFastFoodImg;
  }
  if (key.includes('dessert') || key.includes('sweet') || key.includes('cake') || key.includes('ice cream') || key.includes('bakery')) {
    return catDessertsImg;
  }
  if (key.includes('beverage') || key.includes('drink') || key.includes('juice') || key.includes('shake') || key.includes('tea') || key.includes('coffee')) {
    return catBeveragesImg;
  }
  if (key.includes('thali') || key.includes('meal') || key.includes('combo') || key.includes('tiffin') || key.includes('indian')) {
    return catAllImg;
  }
  return null;
}

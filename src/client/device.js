// Appareil : téléphone ou tablette (écran tactile comme pointeur principal). Sur PC (souris, même avec un
// écran tactile), tout reste false : rien ne change pour le clavier et la manette.
export const IS_MOBILE = typeof matchMedia === 'function' && (navigator.maxTouchPoints || 0) > 0 && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
export const IS_IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1);
// #mobile dans l'adresse : force le mode téléphone (tests sur PC)
export const FORCE_MOBILE = /[#&]mobile\b/.test(location.hash);
export const MOBILE = IS_MOBILE || FORCE_MOBILE;

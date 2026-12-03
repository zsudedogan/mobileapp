// Display: Cormorant Garamond (editoryal, moda dergisi hissi). Gövde: Jost (geometrik, temiz).
export const fonts = {
  display: 'CormorantGaramond_600SemiBold',
  displayItalic: 'CormorantGaramond_500Medium_Italic',
  body: 'Jost_400Regular',
  bodyMedium: 'Jost_500Medium',
} as const;

export const textStyles = {
  display: { fontFamily: fonts.display, fontSize: 38, lineHeight: 42, letterSpacing: -0.5 },
  title: { fontFamily: fonts.display, fontSize: 26, lineHeight: 30 },
  heading: { fontFamily: fonts.bodyMedium, fontSize: 17, lineHeight: 24 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  caption: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  quote: { fontFamily: fonts.displayItalic, fontSize: 20, lineHeight: 26 },
} as const;

export type TextVariant = keyof typeof textStyles;

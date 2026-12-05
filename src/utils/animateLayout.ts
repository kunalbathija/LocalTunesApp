import { LayoutAnimation } from 'react-native';

export function animateLayout(reduced: boolean) {
  if (!reduced) {
    LayoutAnimation.configureNext(LayoutAnimation.create(240, LayoutAnimation.Types.easeInEaseOut, LayoutAnimation.Properties.opacity));
  }
}

export function navigateBack(navigation, fallbackRoute, fallbackParams, options = {}) {
  if (options.preferFallback && fallbackRoute) {
    navigation?.navigate?.(fallbackRoute, fallbackParams);
    return;
  }

  if (navigation?.canGoBack?.()) {
    navigation.goBack();
    return;
  }

  if (fallbackRoute) {
    navigation?.navigate?.(fallbackRoute, fallbackParams);
  }
}

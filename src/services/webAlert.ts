import { Alert, Platform, type AlertButton } from 'react-native';

/**
 * react-native-web's Alert.alert does nothing. This maps it onto window.confirm / window.alert so confirmations
 * (delete, finish workout, stop because unwell) also work in the browser build. Native platforms are untouched.
 */
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  Alert.alert = (title: string, message?: string, buttons?: AlertButton[]) => {
    const text = [title, message].filter(Boolean).join('\n\n');
    if (!buttons || buttons.length <= 1) {
      window.alert(text);
      buttons?.[0]?.onPress?.();
      return;
    }
    // Convention in this app: the last button is the confirming action.
    if (window.confirm(text)) buttons[buttons.length - 1].onPress?.();
    else buttons.find((b) => b.style === 'cancel')?.onPress?.();
  };
}

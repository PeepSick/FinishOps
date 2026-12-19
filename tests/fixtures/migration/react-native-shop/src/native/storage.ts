import * as Keychain from "react-native-keychain";
export async function saveSession(token: string): Promise<void> {
  await Keychain.setGenericPassword("session", token);
}

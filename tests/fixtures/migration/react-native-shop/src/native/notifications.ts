import messaging from "@react-native-firebase/messaging";
export async function registerPush(): Promise<string> {
  return (await messaging().getToken()) ?? "";
}

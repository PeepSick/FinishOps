import { NativeModules } from "react-native";
const { RNYeetBiometrics } = NativeModules as { RNYeetBiometrics: { unlock(): Promise<boolean> } };
export const unlockWithBiometrics = (): Promise<boolean> => RNYeetBiometrics.unlock();

import { NativeModules } from "react-native";
const { BarcodeScanner } = NativeModules as { BarcodeScanner: { scan(): Promise<string | null> } };
export const scanBarcode = (): Promise<string | null> => BarcodeScanner.scan();

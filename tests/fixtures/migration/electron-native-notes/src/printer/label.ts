import { SerialPort } from "serialport";

export async function printLabel(text: string): Promise<void> {
  const port = new SerialPort({ path: "/dev/usb/lp0", baudRate: 9600 });
  await new Promise<void>((resolve, reject) => port.write(text + "\n", (err) => (err ? reject(err) : resolve())));
  port.close();
}

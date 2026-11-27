import { Platform } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { accountDownload } from "../auth/api";

export type ReceiptFormat = "pdf" | "image";

const details: Record<ReceiptFormat, { path: string; extension: string; mime: string }> = {
  pdf: { path: "receipt.pdf", extension: "pdf", mime: "application/pdf" },
  image: { path: "receipt.svg", extension: "svg", mime: "image/svg+xml" },
};

function base64(bytes: Uint8Array) {
  let text = "";
  for (let index = 0; index < bytes.length; index += 0x8000)
    text += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  return globalThis.btoa(text);
}

export async function downloadReceipt(intentId: string, format: ReceiptFormat) {
  const file = details[format];
  const response = await accountDownload(
    "/v1/received/intents/" + encodeURIComponent(intentId) + "/" + file.path,
    file.mime,
  );
  const bytes = new Uint8Array(await response.arrayBuffer());
  const filename = "bridle-receipt-" + intentId + "." + file.extension;
  if (Platform.OS === "web") {
    const blob = new Blob([bytes], { type: file.mime });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
    return;
  }
  const directory = FileSystem.cacheDirectory;
  if (!directory) throw new Error("Couldn’t prepare the receipt download.");
  const uri = directory + filename;
  await FileSystem.writeAsStringAsync(uri, base64(bytes), {
    encoding: FileSystem.EncodingType.Base64,
  });
  if (!(await Sharing.isAvailableAsync()))
    throw new Error("Receipt sharing is not available on this device.");
  await Sharing.shareAsync(uri, { mimeType: file.mime, dialogTitle: "Save Bridle receipt" });
}

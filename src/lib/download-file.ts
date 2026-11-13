/**
 * Hands the browser a file to save, e.g. a CSV export. Browser only: call it
 * from an event handler.
 */
export function downloadFile(fileName: string, contents: string, type: string): void {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  // The browser has started the download by now; the address is no longer needed.
  URL.revokeObjectURL(url);
}

export interface ResponseLifecycle {
  once(event: "finish" | "close", listener: () => void): unknown;
  removeListener(event: "finish" | "close", listener: () => void): unknown;
  writableFinished: boolean;
}

export function observeClientDisconnect(
  response: ResponseLifecycle,
  controller: AbortController,
  onDisconnect: () => void,
): () => void {
  const cleanup = () => {
    response.removeListener("finish", onFinish);
    response.removeListener("close", onClose);
  };
  const onFinish = () => cleanup();
  const onClose = () => {
    if (!response.writableFinished) {
      onDisconnect();
      controller.abort();
    }
    cleanup();
  };

  response.once("finish", onFinish);
  response.once("close", onClose);
  return cleanup;
}

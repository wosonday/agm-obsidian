import { Modal, type App } from "obsidian";
import type { InboxItem } from "./types";

export function addButton(parent: HTMLElement, label: string, click: () => void) {
  const button = parent.ownerDocument.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.addEventListener("click", click);
  parent.append(button);
  return button;
}

export class ReplyModal extends Modal {
  constructor(
    app: App, private item: InboxItem, private terminalStatus: string | null,
    private submit: (text: string) => Promise<void>,
  ) {
    super(app);
  }

  onOpen(): void {
    const { contentEl, item, terminalStatus } = this;
    const doc = contentEl.ownerDocument;
    contentEl.classList.add("agm-reply");
    const heading = doc.createElement("h3");
    heading.textContent = `Trả lời #${item.id} · ${item.terminal} · ${terminalStatus ?? "chưa rõ trạng thái"}`;
    const context = doc.createElement("p");
    context.textContent = item.text;
    const input = doc.createElement("textarea");
    input.rows = 5;
    input.setAttribute("aria-label", "Nội dung trả lời");
    contentEl.append(heading, context, input);

    const confirm = doc.createElement("input");
    confirm.type = "checkbox";
    if (terminalStatus === "working") {
      const label = doc.createElement("label");
      label.append(confirm, " Tôi muốn gửi khi terminal đang làm việc");
      contentEl.append(label);
    }
    const buttons = doc.createElement("div");
    buttons.className = "agm-buttons";
    contentEl.append(buttons);
    addButton(buttons, "Hủy", () => this.close());
    let sending = false;
    const canSend = () => !sending && input.value.trim() !== "" &&
      (terminalStatus !== "working" || confirm.checked);
    const send = addButton(buttons, "Gửi", async () => {
      if (!canSend()) return;
      sending = true;
      send.disabled = true;
      input.disabled = true;
      await this.submit(input.value);
      this.close();
    });
    send.className = "mod-cta";
    send.disabled = true;
    const validate = () => { send.disabled = !canSend(); };
    input.addEventListener("input", validate);
    confirm.addEventListener("change", validate);
    input.focus();
  }

  onClose(): void {
    this.contentEl.replaceChildren();
  }
}

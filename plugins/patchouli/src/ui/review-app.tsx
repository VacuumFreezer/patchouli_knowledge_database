import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { sanitizeTitleToFilename } from "../core/filename.js";
import { MarkdownField, RenderedMarkdown } from "./markdown-field.js";

interface EvidenceDraft {
  claim: string;
  sourceReference: string;
}

interface SourceDraft {
  type: string;
  label: string;
  url?: string;
}

interface ConnectionDraft {
  cardRef: string;
  title: string;
  reason: string;
  selected: boolean;
}

interface ReviewDraft {
  title: string;
  filename: string;
  categories: string[];
  summaryMarkdown: string;
  detailMarkdown: string;
  fyiMarkdown?: string;
  evidence: EvidenceDraft[];
  sources: SourceDraft[];
  connections: ConnectionDraft[];
}

interface PreviewPayload {
  operation?: "create" | "update";
  draft: ReviewDraft;
  collision?: { exists: boolean; cardRef: string };
  target?: { cardRef: string; title: string; revision: string };
  destination?: { cardRef: string; renamed: boolean; collision: boolean };
  pendingToken: string;
  expiresAt: string;
  confirmationRequired: true;
}

interface GroupMember {
  key: string; splitReason: string; selected: boolean; draft: ReviewDraft; resolvedDraft: ReviewDraft; destinationRef: string;
  destinationDirectory?: string; cardRef?: string; expectedRevision?: string; checkpointRefs?: { checkpointId: string; revision: string }[];
}
interface GroupRelationship { fromKey: string; toKey: string; reason: string; selected: boolean }
interface GroupPreview { cards: GroupMember[]; relationships: GroupRelationship[]; pendingToken: string; expiresAt: string }

interface ToolStructuredContent {
  capturePreview?: GroupPreview;
  cards?: { title: string; cardRef: string }[];
  ok?: boolean;
  preview?: PreviewPayload;
  card?: { title: string; cardRef: string; bodyMarkdown?: string };
  error?: { code?: string; message?: string; details?: { savedCards?: unknown[] } };
}

interface JsonRpcResponse {
  jsonrpc: "2.0";
  id?: number;
  result?: unknown;
  error?: unknown;
  method?: string;
  params?: {
    structuredContent?: ToolStructuredContent;
  };
}

declare global {
  interface Window {
    openai?: {
      toolOutput?: ToolStructuredContent;
    };
  }
}

const pendingRequests = new Map<number, {
  resolve: (result: unknown) => void;
  reject: (error: unknown) => void;
}>();
let nextRequestId = 1;

function request(method: string, params: unknown): Promise<unknown> {
  const id = nextRequestId++;
  window.parent.postMessage({ jsonrpc: "2.0", id, method, params }, "*");
  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      pendingRequests.delete(id);
      reject(new Error("Host did not respond"));
    }, 120_000);
    pendingRequests.set(id, {
      resolve: result => { clearTimeout(timeout); resolve(result); },
      reject: error => { clearTimeout(timeout); reject(error); },
    });
  });
}

function notify(method: string, params: unknown): void {
  window.parent.postMessage({ jsonrpc: "2.0", method, params }, "*");
}

function toCardDraft(draft: ReviewDraft): Omit<ReviewDraft, "filename"> {
  const { filename: _filename, ...cardDraft } = draft;
  return {
    ...cardDraft,
    sources: cardDraft.sources.map(({ url, ...source }) => (
      url?.trim() ? { ...source, url: url.trim() } : source
    )),
  };
}

function validationErrors(draft: ReviewDraft): string[] {
  const errors: string[] = [];
  if (!draft.title.trim()) errors.push("Title is required.");
  if (!draft.summaryMarkdown.trim()) errors.push("Summary is required.");
  if (!draft.detailMarkdown.trim()) errors.push("Core is required.");
  if (hasStructuralHeading(draft.summaryMarkdown)) {
    errors.push("Summary cannot contain level-one or level-two headings; use ### or a lower heading level.");
  }
  if (hasStructuralHeading(draft.detailMarkdown)) {
    errors.push("Core cannot contain level-one or level-two headings; use ### or a lower heading level.");
  }
  if (hasStructuralHeading(draft.fyiMarkdown ?? "")) errors.push("FYI cannot contain level-one or level-two headings; use ### or lower.");
  if (draft.connections.some(connection => !connection.reason.trim())) errors.push("Each connection needs a reason.");
  draft.evidence.forEach((item, index) => {
    if (!item.claim.trim() || !item.sourceReference.trim()) {
      errors.push(`Evidence item ${index + 1} needs both a claim and source reference.`);
    }
  });
  draft.sources.forEach((source, index) => {
    if (!source.type.trim() || !source.label.trim()) {
      errors.push(`Source ${index + 1} needs both a type and label.`);
    }
    if (source.url?.trim()) {
      try {
        const parsed = new URL(source.url);
        if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("unsupported protocol");
      } catch {
        errors.push(`Source ${index + 1} URL must be a valid HTTP or HTTPS URL.`);
      }
    }
  });
  return errors;
}

function hasStructuralHeading(markdown: string): boolean {
  const lines = markdown.split(/\r?\n/u);
  let fence: { marker: "`" | "~"; length: number } | undefined;
  let previousLine = "";
  for (const line of lines) {
    const fenceMatch = line.match(/^ {0,3}(`{3,}|~{3,})/u)?.[1];
    if (fenceMatch) {
      const marker = fenceMatch[0] as "`" | "~";
      if (fence?.marker === marker && fenceMatch.length >= fence.length) fence = undefined;
      else if (!fence) fence = { marker, length: fenceMatch.length };
      previousLine = "";
      continue;
    }
    if (fence) continue;
    if (/^ {0,3}#{1,2}(?:[ \t]+|$)/u.test(line)) return true;
    if (previousLine.trim() && /^ {0,3}(?:=+|-+)[ \t]*$/u.test(line)) return true;
    previousLine = line;
  }
  return false;
}

type ChangeDraft = <K extends keyof ReviewDraft>(key: K, value: ReviewDraft[K]) => void;

interface Peer {
  index: number;
  other: GroupMember;
  incoming: boolean;
  link: GroupRelationship;
}

function VaultLink({ connection }: { connection: ConnectionDraft }) {
  const [state, setState] = useState<{ loading?: boolean; markdown?: string; error?: string }>({});
  const [open, setOpen] = useState(false);
  const toggle = async () => {
    setOpen(!open);
    if (open || state.markdown || state.loading) return;
    setState({ loading: true });
    try {
      const result = await request("tools/call", { name: "get_card", arguments: { cardRef: connection.cardRef } }) as { structuredContent?: ToolStructuredContent };
      const output = result.structuredContent;
      if (!output?.ok || !output.card?.bodyMarkdown) {
        setState({ error: output?.error?.message ?? "This card could not be opened." });
      } else setState({ markdown: output.card.bodyMarkdown });
    } catch { setState({ error: "Could not load this card. Close and reopen to retry." }); }
  };
  return <>
    <button className="link" type="button" aria-expanded={open} onClick={toggle}>{connection.title}</button>
    <small>Vault · {connection.cardRef}</small>
    {open && <div className="vault-reader">
      {state.markdown ? <RenderedMarkdown value={state.markdown} /> : state.error || "Loading…"}
    </div>}
  </>;
}

function Connections({ draft, setField, peers, navigate, changePeer, included }: {
  draft: ReviewDraft; setField: ChangeDraft; peers: Peer[]; included: boolean;
  navigate?: (key: string) => void; changePeer?: (index: number, patch: Partial<GroupRelationship>) => void;
}) {
  const outbound = peers.filter(peer => !peer.incoming);
  const inbound = peers.filter(peer => peer.incoming);
  const count = (items: { selected: boolean }[]) => included ? items.filter(item => item.selected).length : 0;
  const selected = count(draft.connections) + count(outbound.map(peer => peer.link));
  function renderPeer({ index, link, other, incoming }: Peer) {
    return <div key={index} className="connection">
      <input type="checkbox" aria-label={incoming ? "Link from " + other.draft.title : "Link to " + other.draft.title}
        disabled={!included || !other.selected} checked={link.selected}
        onChange={event => changePeer?.(index, { selected: event.target.checked })} />
      <div>
        <button type="button" className="link" onClick={() => navigate?.(other.key)}>{other.draft.title}</button>
        <small>{incoming ? "From" : "In this review"} · {other.destinationRef}{other.selected ? "" : " (omitted)"}</small>
        <MarkdownField compact id={"peer-reason-" + index} label="Relationship reason" value={link.reason} rows={2}
          onChange={reason => changePeer?.(index, { reason })} />
      </div>
    </div>;
  }
  const update = (index: number, patch: Partial<ConnectionDraft>) =>
    setField("connections", draft.connections.map((item, i) => i === index ? { ...item, ...patch } : item));
  return <section className="connections">
    <h2>Connections <small>{selected} selected{inbound.length > 0 && " · " + count(inbound.map(peer => peer.link)) + " incoming"}</small></h2>
    {draft.connections.map((connection, index) => (
      <div className="connection" key={connection.cardRef}>
        <input type="checkbox" aria-label={connection.title} disabled={!included}
          checked={included && connection.selected} onChange={event => update(index, { selected: event.target.checked })} />
        <div>
          <VaultLink connection={connection} />
          <MarkdownField compact id={"connection-" + index} label="Connection reason" value={connection.reason} rows={2}
            onChange={reason => update(index, { reason })} />
        </div>
      </div>
    ))}
    {outbound.map(renderPeer)}
    {!peers.length && !draft.connections.length && <em>None.</em>}
    {inbound.length > 0 && <><h3>Backlinks in this review</h3>{inbound.map(renderPeer)}</>}
  </section>;
}

function DraftFields({ draft, setField, destination, updating, expiresAt, properties, peers = [], included = true, navigate, changePeer }: {
  draft: ReviewDraft; setField: ChangeDraft; destination?: string; updating: boolean; expiresAt: string;
  properties?: React.ReactNode; peers?: Peer[]; included?: boolean;
  navigate?: (key: string) => void; changePeer?: (index: number, patch: Partial<GroupRelationship>) => void;
}) {
  const title = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const field = title.current!;
    const resize = () => { field.style.height = "auto"; field.style.height = field.scrollHeight + "px"; };
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [draft.title]);
  return <article className="note">
    <h1><textarea id="title" aria-label="Title" rows={1} placeholder="Untitled" value={draft.title}
      ref={title}
      onKeyDown={event => { if (!event.nativeEvent.isComposing && event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); } }}
      onChange={event => setField("title", event.target.value.replace(/[\r\n]+/g, " "))} /></h1>
    <div className="path" data-destination>{updating ? "Update" : "New"} · {destination}</div>
    <MarkdownField id="summary" label="Summary" value={draft.summaryMarkdown} rows={4} onChange={value => setField("summaryMarkdown", value)} />
    <MarkdownField id="detail" label="Core" value={draft.detailMarkdown} rows={12} onChange={value => setField("detailMarkdown", value)} />
    <MarkdownField id="fyi" label="FYI" value={draft.fyiMarkdown ?? ""} rows={5} onChange={value => setField("fyiMarkdown", value)} />
    <section>
      <h2>Evidence</h2>
      {draft.evidence.map((item, index) => (
        <div className="evidence" key={index}>
          <MarkdownField compact id={"claim-" + index} label={"Paraphrased claim " + (index + 1)} value={item.claim} rows={3}
            onChange={claim => setField("evidence", draft.evidence.map((current, i) => i === index ? { ...current, claim } : current))} />
          <div className="citation">
            <input id={"reference-" + index} aria-label="Source reference" placeholder="Source reference" value={item.sourceReference}
              onChange={event => setField("evidence", draft.evidence.map((current, i) => i === index ? { ...current, sourceReference: event.target.value } : current))} />
            <button type="button" className="quiet" onClick={() => setField("evidence", draft.evidence.filter((_, i) => i !== index))}>Remove evidence</button>
          </div>
        </div>
      ))}
      <button type="button" className="quiet" onClick={() => setField("evidence", [...draft.evidence, { claim: "", sourceReference: "" }])}>Add evidence</button>
    </section>
    <Connections {...{ draft, setField, peers, included, navigate, changePeer }} />
    <details>
      <summary>Sources · {draft.sources.length}</summary>
      {draft.sources.map((source, index) => (
        <div className="repeat three" key={`source-${index}`}>
          <label htmlFor={`source-type-${index}`}>Type</label>
          <input id={`source-type-${index}`} value={source.type} onChange={(event) => setField("sources", draft.sources.map((current, itemIndex) => itemIndex === index ? { ...current, type: event.target.value } : current))} />
          <label htmlFor={`source-label-${index}`}>Label</label>
          <input id={`source-label-${index}`} value={source.label} onChange={(event) => setField("sources", draft.sources.map((current, itemIndex) => itemIndex === index ? { ...current, label: event.target.value } : current))} />
          <label htmlFor={`source-url-${index}`}>URL <span className="hint">(optional)</span></label>
          <input id={`source-url-${index}`} inputMode="url" value={source.url ?? ""} onChange={(event) => setField("sources", draft.sources.map((current, itemIndex) => itemIndex === index ? { ...current, url: event.target.value } : current))} />
          <button type="button" className="quiet" onClick={() => setField("sources", draft.sources.filter((_, itemIndex) => itemIndex !== index))}>Remove source</button>
        </div>
      ))}
      <button type="button" className="quiet" onClick={() => setField("sources", [...draft.sources, { type: "", label: "" }])}>Add source</button>
    </details>
    <details>
      <summary>Properties</summary>
      <label htmlFor="categories">Categories (comma separated)</label>
      <input id="categories" defaultValue={draft.categories.join(", ")}
        onChange={event => setField("categories", event.target.value.split(",").map(value => value.trim()).filter(Boolean))} />
      {properties}
      <small>Review expires {new Date(expiresAt).toLocaleString()}</small>
    </details>
  </article>;
}

function Pagination({ active, cards, navigate }: {
  active: number; cards: GroupMember[]; navigate: (key: string) => void;
}) {
  return <nav className="card-pagination" aria-label="Card pagination">
    <button type="button" aria-label="Previous card" disabled={!active} onClick={() => navigate(cards[active - 1]!.key)}>← Previous card</button>
    <label className="card-jump">Card {active + 1} / {cards.length}
      <select aria-label="Jump to card" value={cards[active]!.key} onChange={event => navigate(event.target.value)}>
        {cards.map((card, index) => <option key={card.key} value={card.key}>
          {index + 1}. {card.draft.title}{card.selected ? "" : " (omitted)"}
        </option>)}
      </select>
    </label>
    <button type="button" aria-label="Next card" disabled={active === cards.length - 1} onClick={() => navigate(cards[active + 1]!.key)}>Next card →</button>
  </nav>;
}

function CaptureReview({ initial }: { initial: GroupPreview }) {
  const [preview, setPreview] = useState(initial);
  const [cards, setCards] = useState(initial.cards);
  const [relationships, setRelationships] = useState(initial.relationships);
  const [active, setActive] = useState(initial.cards[0]!.key);
  const [status, setStatus] = useState<"reviewing" | "busy" | "saved" | "cancelled" | "resume">("reviewing");
  const [feedback, setFeedback] = useState("");
  const [sync, setSync] = useState<"ready" | "pending" | "invalid" | "failed">("ready");
  const revision = useRef(0);
  const body = useRef<HTMLDivElement>(null);
  const activeIndex = cards.findIndex(card => card.key === active);
  const member = cards[activeIndex]!;
  const navigate = (key: string) => {
    setActive(key);
    if (body.current) body.current.scrollTop = 0;
  };
  const changed = () => {
    revision.current++;
    setSync("pending");
    setFeedback("");
  };
  const editCard = (key: string, patch: Partial<GroupMember>) => {
    setCards(current => current.map(card => card.key === key ? { ...card, ...patch } : card));
    changed();
  };
  const include = (key: string, selected: boolean) => {
    editCard(key, { selected });
    if (!selected) setRelationships(current => current.map(link =>
      link.fromKey === key || link.toKey === key ? { ...link, selected: false } : link));
  };
  const peers: Peer[] = [];
  relationships.forEach((link, index) => {
    if (link.fromKey !== active && link.toKey !== active) return;
    const incoming = link.toKey === active;
    const other = cards.find(card => card.key === (incoming ? link.fromKey : link.toKey));
    if (other) peers.push({ other, incoming, link, index });
  });

  useEffect(() => {
    if (sync !== "pending" || status !== "reviewing") return;
    const edit = revision.current;
    let disposed = false;
    const stale = () => disposed || revision.current !== edit;
    const timer = window.setTimeout(async () => {
      const errors = cards.flatMap(card => validationErrors(card.draft).map(error => card.draft.title + " · " + error));
      if (!cards.some(card => card.selected)) errors.push("Select at least one card.");
      if (cards.some(card => !card.splitReason.trim())) errors.push("Add a reason for each card in Properties.");
      if (relationships.some(link => !link.reason.trim())) errors.push("Each connection needs a reason.");
      if (errors.length) { setSync("invalid"); setFeedback(errors[0]!); return; }
      try {
        const result = await request("tools/call", { name: "preview_capture", arguments: {
          refresh: { originalToken: initial.pendingToken, revision: edit },
          cards: cards.map(({ key, splitReason, selected, draft, destinationDirectory, cardRef, expectedRevision, checkpointRefs }) =>
            ({ key, splitReason, selected, draft: toCardDraft(draft), destinationDirectory, cardRef, expectedRevision, checkpointRefs })),
          relationships,
        } }) as { structuredContent?: ToolStructuredContent };
        if (stale()) return;
        const output = result.structuredContent;
        const next = output?.capturePreview;
        if (!output?.ok || !next?.pendingToken || next.cards.length !== cards.length ||
            cards.some((card, i) => card.key !== next.cards[i]?.key)) {
          setSync("failed");
          setFeedback(output?.error?.message ?? "Could not verify all cards. Your edits are still here.");
          return;
        }
        // Never replace a focused editor with the server's trimmed text. Only
        // resolved paths and the confirmation token need to change on refresh.
        setPreview(next);
        setCards(current => current.map((card, i) => ({ ...card, destinationRef: next.cards[i]!.destinationRef })));
        setSync("ready");
      } catch {
        if (stale()) return;
        setSync("failed");
        setFeedback("Preview unavailable. Your edits are still here.");
      }
    }, 450);
    return () => { disposed = true; window.clearTimeout(timer); };
  }, [cards, relationships, sync, status]);

  const finish = async (action: "save" | "cancel") => {
    if (action === "save" && sync !== "ready") return;
    revision.current++;
    setStatus("busy");
    setFeedback(action === "save" ? "Saving…" : "Cancelling…");
    try {
      const result = await request("tools/call", { name: "save_capture", arguments: { pendingToken: action === "cancel" ? initial.pendingToken : preview.pendingToken, action } }) as { structuredContent?: ToolStructuredContent };
      const output = result.structuredContent;
      if (!output?.ok) {
        setStatus(status === "resume" || output?.error?.details?.savedCards?.length ? "resume" : "reviewing");
        setFeedback(output?.error?.message ?? "Could not complete this review. Retry to resume safely.");
        return;
      }
      setStatus(action === "save" ? "saved" : "cancelled");
      setFeedback(action === "save" ? "Saved " + output.cards?.length + " cards." : "Capture cancelled. Nothing written.");
    } catch {
      setStatus(action === "save" ? "resume" : "reviewing");
      setFeedback("The host did not confirm completion. Retry this same review to avoid duplicates.");
    }
  };
  const selected = cards.filter(card => card.selected).length;
  const editable = status === "reviewing";
  return <main className="shell">
    <Pagination active={activeIndex} cards={cards} navigate={navigate} />
    <div className="capture-body" ref={body} role="region" aria-label="Card content" tabIndex={0}>
      <fieldset disabled={!editable}>
        <DraftFields key={member.key} draft={member.draft} destination={member.destinationRef} updating={!!member.cardRef}
          expiresAt={preview.expiresAt} peers={peers} included={member.selected} navigate={navigate}
          changePeer={(index, patch) => {
            setRelationships(current => current.map((link, i) => i === index ? { ...link, ...patch } : link));
            changed();
          }}
          setField={(key, value) => editCard(member.key, { draft: { ...member.draft, [key]: value } })}
          properties={<>
            <label htmlFor="boundary">Why this is a separate concept</label>
            <input id="boundary" value={member.splitReason} onChange={event => editCard(member.key, { splitReason: event.target.value })} />
          </>} />
        <details className="inventory"><summary>Cards in this review · {selected} of {cards.length} selected</summary>
          {cards.map(card => <div key={card.key} className="concept-row">
            <input type="checkbox" aria-label={"Include " + card.draft.title} checked={card.selected}
              onChange={event => include(card.key, event.target.checked)} />
            <div><button type="button" className="link" onClick={() => navigate(card.key)}>{card.draft.title}</button>
              <small>{card.destinationRef}</small></div>
          </div>)}
        </details>
      </fieldset>
    </div>
    <footer>
      <div role="status" aria-live="polite">
        {feedback || (sync === "pending" ? "Checking edits…" : "")}
        {sync === "failed" && editable && <button type="button" onClick={changed}>Retry</button>}
      </div>
      <div className="actions">
        <label><input type="checkbox" checked={member.selected} disabled={!editable}
          onChange={event => include(active, event.target.checked)} /> Include card</label>
        <button type="button" disabled={!editable} onClick={() => void finish("cancel")}>Cancel capture</button>
        <button type="button" className="primary" disabled={sync !== "ready" || (!editable && status !== "resume")}
          onClick={() => void finish("save")}>{status === "resume" ? "Retry save" : "Save all selected cards"}</button>
      </div>
    </footer>
  </main>;
}

function ReviewApp(): React.JSX.Element {
  const [capturePreview, setCapturePreview] = useState<GroupPreview | null>(() => window.openai?.toolOutput?.capturePreview ?? null);
  const [preview, setPreview] = useState<PreviewPayload | null>(() => window.openai?.toolOutput?.preview ?? null);
  const [draft, setDraft] = useState<ReviewDraft | null>(() => window.openai?.toolOutput?.preview?.draft ?? null);
  const [status, setStatus] = useState<"reviewing" | "saving" | "saved" | "cancelled">("reviewing");
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    const receive = (event: MessageEvent<JsonRpcResponse>) => {
      if (event.source !== window.parent) return;
      const message = event.data;
      if (!message || message.jsonrpc !== "2.0") return;
      if (message.id !== undefined && pendingRequests.has(message.id)) {
        const pending = pendingRequests.get(message.id);
        pendingRequests.delete(message.id);
        if (message.error) pending?.reject(message.error);
        else pending?.resolve(message.result);
        return;
      }
      if (message.method === "ui/notifications/tool-result") {
        const output = message.params?.structuredContent;
        if (output?.capturePreview) {
          setCapturePreview(output.capturePreview);
        } else if (output?.preview) {
          setCapturePreview(null);
          setPreview(output.preview);
          setDraft(output.preview.draft);
          setStatus("reviewing");
          setFeedback("");
        } else if (output?.error?.message) {
          setFeedback(output.error.message);
        }
      }
    };
    window.addEventListener("message", receive);
    request("ui/initialize", {
      protocolVersion: "2025-06-18",
      appInfo: { name: "patchouli-card-review", version: "2.0.0" },
      appCapabilities: {},
    }).then(() => {
      notify("ui/notifications/initialized", {});
    }).catch(() => {
      // Older compatible hosts can still deliver tool results without the handshake response.
    });
    return () => window.removeEventListener("message", receive);
  }, []);

  const isUpdate = preview?.operation === "update";

  if (capturePreview) return <CaptureReview key={capturePreview.pendingToken} initial={capturePreview} />;

  if (!preview || !draft) {
    return (
      <main className="shell" aria-live="polite">
        <p className="eyebrow">Patchouli</p>
        <h1>Preparing your card review…</h1>
        <p>The editable draft will appear when the preview result arrives.</p>
      </main>
    );
  }

  const setField = <Key extends keyof ReviewDraft>(key: Key, value: ReviewDraft[Key]) => {
    setFeedback("");
    setDraft((current) => current ? { ...current, [key]: value } : current);
  };

  const save = async () => {
    const errors = validationErrors(draft);
    if (errors.length > 0) {
      setFeedback(errors.join(" "));
      return;
    }
    setStatus("saving");
    setFeedback(isUpdate ? "Updating the confirmed card…" : "Saving the confirmed card…");
    try {
      const result = await request("tools/call", {
        name: isUpdate ? "update_card" : "save_card",
        arguments: {
          pendingToken: preview.pendingToken,
          draft: toCardDraft(draft),
        },
      }) as { structuredContent?: ToolStructuredContent };
      const output = result?.structuredContent;
      if (!output?.ok || output.error) {
        setStatus("reviewing");
        setFeedback(output?.error?.message ?? (isUpdate ? "The card could not be updated." : "The card could not be saved."));
        return;
      }
      setStatus("saved");
      setFeedback(`${isUpdate ? "Updated" : "Saved"} ${output.card?.title ?? draft.title}.`);
    } catch {
      setStatus("reviewing");
      setFeedback("The host could not complete the save. You can retry while the preview token is valid.");
    }
  };

  const cancel = () => {
    setStatus("cancelled");
    setFeedback(`${isUpdate ? "Update" : "Draft"} cancelled. Nothing was written to the vault.`);
    request("ui/message", {
      role: "user",
      content: [{ type: "text", text: `Cancel the Patchouli ${isUpdate ? "update" : "draft"} “${draft.title}”. Do not ${isUpdate ? "update" : "save"} it.` }],
    }).catch(() => undefined);
  };

  const original = preview.destination?.cardRef ?? preview.collision?.cardRef;
  let destination = original;
  if (original && draft.title !== preview.draft.title) {
    try { destination = original.slice(0, original.lastIndexOf("/") + 1) + sanitizeTitleToFilename(draft.title); }
    catch { destination = "Choose a valid title"; }
  }
  const collision = destination === original && (isUpdate ? preview.destination?.collision : preview.collision?.exists);
  return <form className="shell" onSubmit={event => { event.preventDefault(); void save(); }}
    onKeyDown={event => { if (event.key === "Enter" && event.target instanceof HTMLInputElement) event.preventDefault(); }}>
    <div key={preview.pendingToken} className="capture-body" role="region" aria-label="Card content">
      {collision && <p className="warning" role="alert">{original} already exists. Change the title before saving.</p>}
      <fieldset disabled={status !== "reviewing"}>
        <DraftFields key={preview.pendingToken} draft={draft} setField={setField} updating={isUpdate}
          destination={destination} expiresAt={preview.expiresAt}
          properties={preview.target && <small>Original · {preview.target.cardRef}</small>} />
      </fieldset>
    </div>
    <footer>
      <div role="status" aria-live="polite">{feedback}</div>
      <div className="actions">
        <button type="button" onClick={cancel} disabled={status !== "reviewing"}>Cancel</button>
        <button type="submit" className="primary" disabled={status !== "reviewing"}>{status === "saving" ? (isUpdate ? "Updating…" : "Saving…") : (isUpdate ? "Update card" : "Save card")}</button>
      </div>
    </footer>
  </form>;
}

const root = document.getElementById("root");
if (root) createRoot(root).render(<ReviewApp />);

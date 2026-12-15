import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";

const pluginRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const html = await readFile(path.join(pluginRoot, "dist", "review-app.html"), "utf8");

function preview() {
  return {
    draft: {
      title: "UI Review",
      filename: "UI Review.md",
      categories: ["Testing"],
      summaryMarkdown: "Initial summary.",
      detailMarkdown: "Initial detailed explanation with $x^2$.\n\n$$\n\\int_0^1 x^2\\,dx = \\frac{1}{3}\n$$\n\n![tracking pixel](https://example.com/pixel.png)",
      evidence: [{ claim: "Initial claim", sourceReference: "Fixture" }],
      sources: [{ type: "text", label: "Fixture" }],
      connections: [{ cardRef: "Patchouli/Related.md", title: "Related", reason: "Shared topic", selected: false }],
    },
    collision: { exists: false, cardRef: "Patchouli/UI Review.md" },
    pendingToken: "p".repeat(43),
    expiresAt: "2030-01-01T00:00:00.000Z",
    confirmationRequired: true,
  };
}

async function waitFor(check, message = "condition") {
  const deadline = Date.now() + 2_000;
  while (Date.now() < deadline) {
    const value = check();
    if (value) return value;
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  throw new Error(`Timed out waiting for ${message}`);
}

async function widget(previewPayload = preview(), group = false) {
  const messages = [];
  const dom = new JSDOM(html, {
    runScripts: "dangerously",
    pretendToBeVisual: true,
    url: "https://patchouli.local/",
    beforeParse(window) {
      window.postMessage = (message) => {
        messages.push(message);
      };
    },
  });
  const { window } = dom;
  await waitFor(() => messages.some((message) => message.method === "ui/initialize"), "ui initialization");
  window.dispatchEvent(new window.MessageEvent("message", {
    source: window.parent,
    data: {
      jsonrpc: "2.0",
      method: "ui/notifications/tool-result",
      params: { structuredContent: { ok: true, [group ? "capturePreview" : "preview"]: previewPayload } },
    },
  }));
  await waitFor(() => window.document.querySelector("#title"), "review form");
  await waitFor(() => window.document.querySelector('[data-preview-for="core"] .katex'), "rendered math preview");
  assert.equal(window.document.querySelector('[data-preview-for="core"] img'), null);
  assert.match(window.document.querySelector('[data-preview-for="core"] .image-placeholder').textContent, /tracking pixel/u);
  return { dom, window, messages };
}

function input(window, selector, value) {
  const element = window.document.querySelector(selector);
  const prototype = element instanceof window.HTMLTextAreaElement
    ? window.HTMLTextAreaElement.prototype
    : window.HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototype, "value").set.call(element, value);
  element.dispatchEvent(new window.Event("input", { bubbles: true }));
  return element;
}

function groupPreview() {
  const original = preview();
  return { pendingToken: original.pendingToken, expiresAt: original.expiresAt, confirmationRequired: true,
    cards: ["Tokenization", "Unicode"].map((title, index) => ({ key: `card${index}`, splitReason: index ? "General prerequisite" : "NLP mechanism", selected: true, draft: { ...original.draft, title, fyiMarkdown: "Model example.", connections: [] }, resolvedDraft: original.draft, destinationRef: `NLP/${title}.md` })),
    relationships: [{ fromKey: "card0", toKey: "card1", reason: "UTF-8 explains the byte representation.", selected: true }],
  };
}

test("group UI edits all fields, refreshes renamed peer targets, and saves only the refreshed token", async () => {
  const { dom, window, messages } = await widget(groupPreview(), true);
  const button = text => [...window.document.querySelectorAll('button')].find(element => element.textContent === text);
  const reply = (call, structuredContent) => window.dispatchEvent(new window.MessageEvent('message', { source: window.parent, data: { jsonrpc: '2.0', id: call.id, result: { structuredContent } } }));
  try {
    assert.match(window.document.querySelector('.connections h2').textContent, /1 selected/);
    assert.equal(button('Refresh preview'), undefined);
    button('Unicode').click(); await waitFor(() => window.document.querySelector('#title').value === 'Unicode');
    input(window, '#title', 'Unicode renamed'); input(window, '#fyi', 'Worked example revised.');
    input(window, '#detail', 'Core with $x^2$.'); input(window, '#claim-0', 'Edited evidence');
    input(window, '#source-label-0', 'Edited source'); input(window, '#peer-reason-0', 'Chinese and emoji use UTF-8 bytes.');
    await waitFor(() => button('Save all selected cards').disabled);
    assert.equal(messages.some(message => message.params?.name === 'save_capture'), false);
    const refresh = await waitFor(() => messages.find(message => message.params?.name === 'preview_capture'));
    const args = refresh.params.arguments;
    assert.equal(args.cards[1].draft.title, 'Unicode renamed'); assert.equal(args.cards[1].draft.fyiMarkdown, 'Worked example revised.');
    assert.equal(args.cards[1].draft.evidence[0].claim, 'Edited evidence'); assert.equal(args.cards[1].draft.sources[0].label, 'Edited source');
    assert.equal('resolvedDraft' in args.cards[1], false);
    const refreshed = groupPreview(); refreshed.pendingToken = 'r'.repeat(43);
    refreshed.cards[1].draft = { ...refreshed.cards[1].draft, ...args.cards[1].draft }; refreshed.cards[1].destinationRef = 'NLP/Unicode renamed.md';
    reply(refresh, { ok: true, capturePreview: refreshed });
    await waitFor(() => !button('Save all selected cards').disabled);
    assert.match(window.document.body.textContent, /NLP\/Unicode renamed.md/);
    button('Save all selected cards').click();
    const save = await waitFor(() => messages.find(message => message.params?.name === 'save_capture'));
    assert.deepEqual(Object.keys(save.params.arguments).sort(), ['action', 'pendingToken']);
    assert.equal(save.params.arguments.pendingToken, 'r'.repeat(43));
    reply(save, { ok: false, error: { message: 'Only part of the capture was saved. Retry this same token.' } });
    await waitFor(() => !button('Save all selected cards').disabled);
    assert.match(window.document.querySelector('[role="status"]').textContent, /Only part/);
    button('Save all selected cards').click();
    const retry = await waitFor(() => messages.filter(message => message.params?.name === 'save_capture')[1]);
    assert.equal(retry.params.arguments.pendingToken, save.params.arguments.pendingToken);
    reply(retry, { ok: true, cards: [{ title: 'Tokenization' }, { title: 'Unicode renamed' }] });
    await waitFor(() => window.document.querySelector('[role="status"]').textContent === 'Saved 2 cards.');
  } finally { dom.window.close(); }
});

test("group UI omission deselects dangling peers and cancellation calls only token invalidation", async () => {
  const { dom, window, messages } = await widget(groupPreview(), true);
  try {
    window.document.querySelector('input[aria-label="Include Unicode"]').click();
    await waitFor(() => [...window.document.querySelectorAll('input[type="checkbox"]')].filter(input => input.disabled).length === 1);
    const peer = [...window.document.querySelectorAll('input[type="checkbox"]')].find(input => input.disabled);
    assert.equal(peer.checked, false);
    [...window.document.querySelectorAll('button')].find(button => button.textContent === 'Cancel capture').click();
    const cancel = await waitFor(() => messages.find(message => message.params?.name === 'save_capture'));
    assert.equal(cancel.params.arguments.action, 'cancel');
    assert.equal(messages.some(message => message.params?.name === 'save_card'), false);
  } finally { dom.window.close(); }
});

test("edits every draft group, enters categories, selects links, and calls save_card", async () => {
  const { dom, window, messages } = await widget();
  try {
    input(window, "#title", "Edited UI Review");
    input(window, "#categories", "Testing, Interface");
    input(window, "#summary", "Edited summary.");
    const editedDetail = "### Derivation\n\nEdited detail with\n\n$$\nx = \\frac{2}{1}\n$$";
    input(window, "#detail", editedDetail);
    input(window, "#claim-0", "Edited claim");
    input(window, "#reference-0", "Edited fixture");
    input(window, "#source-type-0", "markdown");
    input(window, "#source-label-0", "Edited source");
    input(window, "#source-url-0", "https://example.com/source");
    const connection = window.document.querySelector('input[type="checkbox"]');
    connection.click();
    await new Promise((resolve) => setTimeout(resolve, 0));

    const focusables = [...window.document.querySelectorAll("input, textarea, button")];
    focusables[0].focus();
    assert.equal(window.document.activeElement, focusables[0]);
    assert.equal(window.document.querySelectorAll('[tabindex^="-"]').length, 0);

    window.document.querySelector('button[type="submit"]').click();
    const call = await waitFor(
      () => messages.find((message) => message.method === "tools/call" && message.params?.name === "save_card"),
      "save tool call",
    );
    assert.equal(call.params.arguments.pendingToken, "p".repeat(43));
    assert.equal(call.params.arguments.draft.title, "Edited UI Review");
    assert.deepEqual(Array.from(call.params.arguments.draft.categories), ["Testing", "Interface"]);
    assert.equal(call.params.arguments.draft.summaryMarkdown, "Edited summary.");
    assert.equal(call.params.arguments.draft.detailMarkdown, editedDetail);
    assert.equal("annotation" in call.params.arguments.draft, false);
    assert.equal("understandingMarkdown" in call.params.arguments.draft, false);
    assert.equal(call.params.arguments.draft.evidence[0].claim, "Edited claim");
    assert.equal(call.params.arguments.draft.sources[0].url, "https://example.com/source");
    assert.equal(call.params.arguments.draft.connections[0].selected, true);
    assert.equal("filename" in call.params.arguments.draft, false);
  } finally {
    dom.window.close();
  }
});

test("requires Summary and Detail with accessible feedback and does not call save for invalid edits", async () => {
  for (const [selector, message] of [["#summary", "Summary is required."], ["#detail", "Core is required."]]) {
    const { dom, window, messages } = await widget();
    try {
      input(window, selector, " ");
      await new Promise((resolve) => setTimeout(resolve, 0));
      window.document.querySelector('button[type="submit"]').click();
      const status = await waitFor(
        () => window.document.querySelector('[role="status"]')?.textContent.includes(message),
        "validation status",
      );
      assert.equal(status, true);
      assert.equal(messages.some((item) => item.method === "tools/call"), false);
    } finally {
      dom.window.close();
    }
  }
});

test("rejects server-owned headings before calling save_card", async () => {
  const { dom, window, messages } = await widget();
  try {
    input(window, "#detail", "## Evidence\nInjected section");
    await new Promise((resolve) => setTimeout(resolve, 0));
    window.document.querySelector('button[type="submit"]').click();
    await waitFor(
      () => window.document.querySelector('[role="status"]')?.textContent.includes("Core cannot contain"),
      "heading validation status",
    );
    assert.equal(messages.some((item) => item.method === "tools/call"), false);
  } finally {
    dom.window.close();
  }
});

test("Cancel is explicit, calls ui/message, and never calls save_card", async () => {
  const { dom, window, messages } = await widget();
  try {
    [...window.document.querySelectorAll("button")].find((button) => button.textContent === "Cancel").click();
    const message = await waitFor(
      () => messages.find((item) => item.method === "ui/message"),
      "cancel message",
    );
    assert.match(message.params.content[0].text, /Do not save/u);
    assert.match(window.document.querySelector('[role="status"]').textContent, /Nothing was written/u);
    assert.equal(messages.some((item) => item.method === "tools/call"), false);
  } finally {
    dom.window.close();
  }
});

test("renders an update review and calls only update_card after confirmation", async () => {
  const updatePreview = {
    ...preview(),
    operation: "update",
    collision: undefined,
    target: {
      cardRef: "Patchouli/UI Review.md",
      title: "UI Review",
      revision: "a".repeat(64),
    },
    destination: {
      cardRef: "Patchouli/UI Review.md",
      renamed: false,
      collision: false,
    },
  };
  const { dom, window, messages } = await widget(updatePreview);
  try {
    assert.equal(window.document.querySelector("h1 #title").value, "UI Review");
    assert.match(window.document.querySelector('button[type="submit"]').textContent, /Update card/u);
    window.document.querySelector('button[type="submit"]').click();
    const call = await waitFor(
      () => messages.find((message) => message.method === "tools/call"),
      "update tool call",
    );
    assert.equal(call.params.name, "update_card");
    assert.equal(call.params.arguments.pendingToken, "p".repeat(43));
    assert.equal(messages.some((message) => message.params?.name === "save_card"), false);
  } finally {
    dom.window.close();
  }
});

test("shows a host save failure, allows retry, then confirms success without a duplicate request", async () => {
  const { dom, window, messages } = await widget();
  try {
    window.document.querySelector('button[type="submit"]').click();
    const first = await waitFor(() => messages.find((item) => item.method === "tools/call"));
    window.dispatchEvent(new window.MessageEvent("message", { source: window.parent, data: { jsonrpc: "2.0", id: first.id, result: { structuredContent: { ok: false, error: { code: "IO_ERROR", message: "Temporary write failure." } } } } }));
    await waitFor(() => window.document.querySelector('[role="status"]').textContent.includes("Temporary write failure"));
    assert.equal(window.document.querySelector('button[type="submit"]').disabled, false);
    window.document.querySelector('button[type="submit"]').click();
    const second = await waitFor(() => messages.filter((item) => item.method === "tools/call")[1]);
    assert.equal(second.params.arguments.pendingToken, first.params.arguments.pendingToken);
    window.dispatchEvent(new window.MessageEvent("message", { source: window.parent, data: { jsonrpc: "2.0", id: second.id, result: { structuredContent: { ok: true, card: { title: "UI Review", cardRef: "Patchouli/UI Review.md" } } } } }));
    await waitFor(() => window.document.querySelector('[role="status"]').textContent.includes("Saved UI Review"));
    assert.equal(window.document.querySelector('button[type="submit"]').disabled, true);
    assert.equal(messages.filter((item) => item.method === "tools/call").length, 2);
  } finally { dom.window.close(); }
});

test("pagination reaches all eight cards, preserves edits and selection, and does not mutate the preview token", async () => {
  const group = groupPreview();
  group.cards = Array.from({ length: 8 }, (_, i) => ({ ...group.cards[i % 2], key: `card${i}`, draft: { ...group.cards[i % 2].draft, title: `Concept ${i + 1}` } }));
  const { dom, window, messages } = await widget(group, true);
  const button = text => [...window.document.querySelectorAll('button')].find(element => element.textContent === text);
  try {
    assert.equal(button('← Previous card').disabled, true);
    input(window, '#summary', 'Preserved first-page edit.');
    for (let i = 1; i < 8; i++) {
      const body = window.document.querySelector('.capture-body'); body.scrollTop = 900;
      button('Next card →').click();
      await waitFor(() => window.document.querySelector('#title').value === `Concept ${i + 1}`);
      assert.equal(body.scrollTop, 0);
      assert.match(window.document.querySelector('.card-jump').textContent, new RegExp(`Card ${i + 1} / 8`));
    }
    assert.equal(button('Next card →').disabled, true);
    input(window, '#fyi', 'Eighth page example.');
    const jump = window.document.querySelector('select[aria-label="Jump to card"]');
    jump.value = 'card0'; jump.dispatchEvent(new window.Event('change', { bubbles: true }));
    await waitFor(() => window.document.querySelector('#summary').value === 'Preserved first-page edit.');
    jump.value = 'card7'; jump.dispatchEvent(new window.Event('change', { bubbles: true }));
    await waitFor(() => window.document.querySelector('#fyi').value === 'Eighth page example.');
    button('← Previous card').click();
    await waitFor(() => window.document.querySelector('#title').value === 'Concept 7');
    assert.equal(button('Save all selected cards').disabled, true);
    assert.equal(messages.some(message => message.params?.name === 'save_capture'), false);
  } finally { dom.window.close(); }
});

test("paging alone keeps save available; a replacement capture resets to its first card", async () => {
  const { dom, window, messages } = await widget(groupPreview(), true);
  const button = text => [...window.document.querySelectorAll('button')].find(element => element.textContent === text);
  try {
    button('Next card →').click();
    await waitFor(() => window.document.querySelector('#title').value === 'Unicode');
    assert.equal(button('Save all selected cards').disabled, false);
    assert.equal(messages.some(message => message.method === 'tools/call'), false);
    const replacement = groupPreview(); replacement.pendingToken = 'n'.repeat(43);
    replacement.cards = [replacement.cards[0]]; replacement.relationships = [];
    window.dispatchEvent(new window.MessageEvent('message', { source: window.parent, data: {
      jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { structuredContent: { ok: true, capturePreview: replacement } },
    } }));
    await waitFor(() => window.document.querySelector('#title').value === 'Tokenization');
    assert.equal(button('← Previous card').disabled, true);
    assert.equal(button('Next card →').disabled, true);
  } finally { dom.window.close(); }
});

test("mixed-directory cards all remain pageable and refresh retains exact destination overrides", async () => {
  const group = groupPreview();
  group.cards = Array.from({ length: 12 }, (_, i) => ({ ...group.cards[i % 2], key: `c${i}`, destinationDirectory: `${i % 2 ? 'Fundamentals' : 'NLP'}/Oct_26_26`, destinationRef: `${i % 2 ? 'Fundamentals' : 'NLP'}/Oct_26_26/Card ${i}.md`, draft: { ...group.cards[i % 2].draft, title: `Card ${i}` } }));
  group.relationships = [];
  const { dom, window, messages } = await widget(group, true);
  try {
    for (let i = 0; i < 12; i++) {
      const jump = window.document.querySelector('select[aria-label="Jump to card"]');
      jump.value = `c${i}`; jump.dispatchEvent(new window.Event('change', { bubbles: true }));
      await waitFor(() => window.document.querySelector('#title').value === `Card ${i}`);
      assert.ok(window.document.querySelector('[data-destination]').textContent.includes(group.cards[i].destinationRef));
    }
    input(window, '#summary', 'Edited final card.');
    const refresh = await waitFor(() => messages.find(m => m.params?.name === 'preview_capture'));
    assert.equal(refresh.params.arguments.cards.length, 12);
    assert.deepEqual(Array.from(refresh.params.arguments.cards, c => c.destinationDirectory), group.cards.map(c => c.destinationDirectory));
  } finally { dom.window.close(); }
});

test("clicking a repeated formula edits only that occurrence, including after a length-changing direct switch", async () => {
  const data = preview();
  const prefix = '中文😀 $z$ and $z$ with `$z$` and \\$3.\n\n';
  data.draft.detailMarkdown = prefix + data.draft.detailMarkdown;
  const { dom, window, messages } = await widget(data);
  const doc = window.document;
  const formulas = () => doc.querySelectorAll('[data-preview-for="core"] button.formula');
  try {
    assert.equal(formulas().length, 4);
    formulas()[1].querySelector('.katex').click();
    await waitFor(() => doc.activeElement.classList.contains('formula-source'));
    assert.equal(doc.activeElement.value, '$z$');
    assert.equal(doc.activeElement.selectionStart, 2);
    assert.equal(doc.querySelectorAll('.markdown-field textarea:not([hidden])').length, 1);
    assert.equal(formulas().length, 3);
    assert.ok(doc.querySelector('.katex-display'));
    const field = input(window, '.formula-source', '$\\frac{1');
    await waitFor(() => doc.querySelector('#detail').value.includes('$\\frac{1'));
    assert.equal(field, doc.activeElement);
    input(window, '.formula-source', '$\\frac{1}{2}$');
    await waitFor(() => doc.querySelector('#detail').value.includes('$\\frac{1}{2}$'));
    formulas()[1].click();
    await waitFor(() => doc.activeElement.value === '$x^2$');
    input(window, '.formula-source', '$y$');
    doc.querySelector('#title').focus();
    await waitFor(() => formulas().length === 4 && !doc.querySelector('.formula-source'));
    assert.ok(formulas()[1].querySelector('.mfrac'));
    doc.querySelector('button[type="submit"]').click();
    const save = await waitFor(() => messages.find(m => m.params?.name === 'save_card'));
    assert.equal(save.params.arguments.draft.detailMarkdown,
      data.draft.detailMarkdown.replace('and $z$', 'and $\\frac{1}{2}$').replace('$x^2$', '$y$'));
  } finally { dom.window.close(); }
});

test("display math auto-renders on blur, survives paging, and refresh sends exact source", async () => {
  const group = groupPreview();
  const { dom, window, messages } = await widget(group, true);
  const doc = window.document;
  const click = label => [...doc.querySelectorAll('button')].find(b => b.textContent === label).click();
  const display = '$$\n\\sum_{i=1}^n i = \\frac{n(n+1)}2\n$$';
  try {
    doc.querySelector('.katex-display').click();
    await waitFor(() => doc.activeElement.value?.includes('\\int_0'));
    assert.equal(doc.activeElement.value, '$$\n\\int_0^1 x^2\\,dx = \\frac{1}{3}\n$$');
    assert.equal(doc.activeElement.selectionStart, doc.activeElement.value.length - 3);
    assert.ok(doc.querySelector('.formula.inline .katex-mathml math'));
    input(window, '.formula-source', display);
    doc.activeElement.blur();
    await waitFor(() => doc.querySelector('.katex-display .mfrac') && !doc.querySelector('.formula-source'));
    click('Next card →');
    await waitFor(() => doc.querySelector('#title').value === 'Unicode');
    assert.ok(doc.querySelector('#detail').value.includes('\\int_0'));
    click('← Previous card');
    await waitFor(() => doc.querySelector('#title').value === 'Tokenization');
    assert.ok(doc.querySelector('#detail').value.includes(display));
    const call = await waitFor(() => messages.find(m => m.params?.name === 'preview_capture'));
    assert.ok(call.params.arguments.cards[0].draft.detailMarkdown.includes(display));
    assert.equal(call.params.arguments.cards[1].draft.detailMarkdown, group.cards[1].draft.detailMarkdown);
    assert.equal(messages.some(m => m.params?.name === 'save_capture'), false);
  } finally { dom.window.close(); }
});

test("an invalid formula is fixable in place, and code samples stay literal", async () => {
  const data = preview();
  data.draft.detailMarkdown += '\n\n$\\sqrt{$\n\n```python\nprint("$x$")\n```';
  const { dom, window } = await widget(data);
  const doc = window.document;
  try {
    assert.match(doc.querySelector('.math-error').textContent, /Click to correct/);
    assert.equal(doc.querySelector('pre code').textContent.trim(), 'print("$x$")');
    doc.querySelector('.math-error').click();
    await waitFor(() => doc.activeElement.value === '$\\sqrt{$');
    input(window, '.formula-source', '$\\sqrt{x}$');
    doc.activeElement.blur();
    await waitFor(() => !doc.querySelector('.math-error') && doc.querySelector('.katex .sqrt'));
    assert.equal(doc.querySelectorAll('button.formula').length, 3);
  } finally { dom.window.close(); }
});

test("prose stays editable and formula editing in a connection does not toggle selection", async () => {
  const data = preview();
  data.draft.connections[0].reason = 'Dependency $x$';
  const { dom, window } = await widget(data);
  const doc = window.document;
  try {
    doc.querySelector('button[aria-label="Summary Markdown"]').click();
    await waitFor(() => doc.activeElement.id === 'summary');
    input(window, '#summary', 'Updated prose with $n$.');
    doc.activeElement.blur();
    await waitFor(() => doc.querySelector('[data-preview-for="summary"] .katex'));
    doc.querySelector('.connection button.formula').click();
    await waitFor(() => doc.activeElement.value === '$x$');
    input(window, '.formula-source', '$y$');
    doc.activeElement.blur();
    await waitFor(() => doc.querySelector('#connection-0').value === 'Dependency $y$');
    assert.equal(doc.querySelector('.connection input').checked, false);
  } finally { dom.window.close(); }
});

function respond(window, call, structuredContent) {
  window.dispatchEvent(new window.MessageEvent('message', {
    source: window.parent, data: { jsonrpc: '2.0', id: call.id, result: { structuredContent } },
  }));
}

test("note opens with a single title, Summary and Core. Click edits only the chosen block", async () => {
  const data = preview();
  data.draft.detailMarkdown = '### Section\n\nFirst.\n\nSecond.\n\n' + data.draft.detailMarkdown;
  const { dom, window, messages } = await widget(data);
  const doc = window.document;
  try {
    assert.equal(doc.querySelectorAll('h1').length, 1);
    assert.deepEqual([...doc.querySelectorAll('h2')].slice(0, 3).map(h => h.textContent), ['Summary', 'Core', 'FYI']);
    for (const selector of ['#categories', '#source-label-0']) assert.equal(doc.querySelector(selector).closest('details').open, false);
    const core = doc.querySelector('[data-preview-for="core"]');
    core.querySelectorAll('p')[1].click();
    await waitFor(() => doc.activeElement.value === 'Second.');
    assert.ok(core.querySelector('.katex'));
    assert.equal(core.querySelector('p').textContent, 'First.');
    input(window, '.block-source', 'Updated **second**.');
    doc.activeElement.blur();
    await waitFor(() => core.querySelector('strong')?.textContent === 'second');
    assert.equal(doc.querySelector('#detail').value, data.draft.detailMarkdown.replace('Second.', 'Updated **second**.'));
    input(window, '#title', 'Edited: Title');
    await waitFor(() => doc.querySelector('[data-destination]').textContent.endsWith('Edited- Title.md'));
    assert.equal(messages.some(m => m.method === 'tools/call'), false);
  } finally { dom.window.close(); }
});

test("vault links and peers share a count, incoming links navigate without duplicating outbound links", async () => {
  const group = groupPreview();
  group.cards[0].draft.connections = [{ ...preview().draft.connections[0], selected: true }];
  const { dom, window, messages } = await widget(group, true);
  const doc = window.document;
  try {
    const heading = () => doc.querySelector('.connections h2').textContent;
    assert.match(heading(), /2 selected/);
    doc.querySelector('.connection .link').click();
    const read = await waitFor(() => messages.find(m => m.params?.name === 'get_card'));
    assert.equal(read.params.arguments.cardRef, 'Patchouli/Related.md');
    respond(window, read, { ok: true, card: { bodyMarkdown: 'Related **note** $x$' } });
    await waitFor(() => doc.querySelector('.vault-reader .katex'));
    assert.equal(doc.querySelector('.vault-reader button'), null);
    doc.querySelector('.connection input').click();
    await waitFor(() => /1 selected/.test(heading()));
    doc.querySelectorAll('.connection .link')[1].click();
    await waitFor(() => doc.querySelector('#title').value === 'Unicode');
    assert.match(heading(), /0 selected.*1 incoming/);
    doc.querySelector('.connection input').click();
    await waitFor(() => /0 incoming/.test(heading()));
    doc.querySelector('.connection .link').click();
    await waitFor(() => doc.querySelector('#title').value === 'Tokenization');
    assert.match(heading(), /0 selected/);
    const refresh = await waitFor(() => messages.find(m => m.params?.name === 'preview_capture'));
    assert.equal(refresh.params.arguments.relationships[0].selected, false);
    assert.equal(refresh.params.arguments.cards[0].draft.connections.length, 1);
    assert.equal(refresh.params.arguments.cards[0].draft.connections[0].selected, false);
  } finally { dom.window.close(); }
});

test("only the latest automatic check can enable save, without stealing focus or trimming input", async () => {
  const { dom, window, messages } = await widget(groupPreview(), true);
  const doc = window.document;
  const refreshes = () => messages.filter(m => m.params?.name === 'preview_capture');
  try {
    doc.querySelector('[data-preview-for="summary"] p').click();
    await waitFor(() => doc.querySelector('.block-source'));
    const field = input(window, '.block-source', 'First');
    input(window, '.block-source', 'Second');
    const older = await waitFor(() => refreshes()[0]);
    assert.equal(older.params.arguments.cards[0].draft.summaryMarkdown, 'Second');
    input(window, '.block-source', 'Latest ');
    const newer = await waitFor(() => refreshes()[1]);
    assert.equal(doc.querySelector('.primary').disabled, true);
    const next = groupPreview();
    next.pendingToken = 'z'.repeat(43);
    next.cards[0].draft.summaryMarkdown = 'Latest';
    respond(window, newer, { ok: true, capturePreview: next });
    await waitFor(() => !doc.querySelector('.primary').disabled);
    respond(window, older, { ok: true, capturePreview: groupPreview() });
    await new Promise(resolve => setTimeout(resolve, 15));
    assert.equal(doc.activeElement, field);
    assert.equal(field.value, 'Latest ');
    assert.equal(doc.querySelector('#summary').value, 'Latest ');
    assert.equal(messages.some(m => m.params?.name === 'save_capture'), false);
    doc.querySelector('.primary').click();
    const save = await waitFor(() => messages.find(m => m.params?.name === 'save_capture'));
    assert.equal(save.params.arguments.pendingToken, next.pendingToken);
    assert.equal(refreshes().length, 2);
  } finally { dom.window.close(); }
});

test("invalid drafts never auto-submit, failed checks retry and an in-flight check cannot revive a cancelled preview", async () => {
  const { dom, window, messages } = await widget(groupPreview(), true);
  const doc = window.document;
  const refreshes = () => messages.filter(m => m.params?.name === 'preview_capture');
  try {
    input(window, '#summary', '');
    await waitFor(() => doc.querySelector('[role=status]').textContent.includes('Summary is required'));
    assert.equal(refreshes().length, 0);
    input(window, '#summary', 'Valid again');
    const failed = await waitFor(() => refreshes()[0]);
    respond(window, failed, { ok: false, error: { message: 'Temporary error' } });
    await waitFor(() => doc.querySelector('[role=status] button'));
    assert.equal(doc.querySelector('.primary').disabled, true);
    assert.equal(doc.querySelector('#summary').value, 'Valid again');
    doc.querySelector('[role=status] button').click();
    const retry = await waitFor(() => refreshes()[1]);
    assert.deepEqual(failed.params.arguments.cards, retry.params.arguments.cards);
    assert.ok(retry.params.arguments.refresh.revision > failed.params.arguments.refresh.revision);
    assert.equal(retry.params.arguments.refresh.originalToken, groupPreview().pendingToken);
    doc.querySelector('.actions button').click();
    const cancel = await waitFor(() => messages.find(m => m.params?.name === 'save_capture'));
    assert.equal(cancel.params.arguments.action, 'cancel');
    respond(window, cancel, { ok: true, cancelled: true });
    respond(window, retry, { ok: true, capturePreview: groupPreview() });
    await waitFor(() => doc.querySelector('[role=status]').textContent.includes('cancelled'));
    assert.equal(doc.querySelector('.primary').disabled, true);
    assert.equal(messages.filter(m => m.params?.name === 'save_capture').length, 1);
  } finally { dom.window.close(); }
});

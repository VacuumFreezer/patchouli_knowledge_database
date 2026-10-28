# Concept boundaries and depth

Prefer a small set of coherent, substantial cards when the user has not specified a count. Inventory the knowledge first, then consolidate closely related material before assigning titles. The preview tool’s capacity is a ceiling, never a target. Follow an explicit user grouping/count when supplied, explaining any real conflict rather than padding or silently dropping knowledge.

## When to split

A separate card needs enough substance to review independently and at least one meaningful boundary:

- **Different-domain prerequisite:** the user discovers a gap in more general knowledge. ASCII/Unicode developed during a tokenization lesson belongs to computer fundamentals; tokenization belongs to NLP. Separate and link them when the encoding explanation is useful independently.
- **Clear technical transition:** the conversation moves between distinct approaches with their own mechanisms, assumptions and reasoning, such as algorithm-based methods and learning-based methods. A short comparison inside one explanation is not automatically a transition.
- **Important standalone concept or family:** a substantive Word2Vec explanation merits its own retrieval entry. Importance must be supported by what was actually explained; a passing name is insufficient. PPO and GRPO can warrant separate cards when each is developed as a substantial method/family, even though one extends the other.
- **Sustained clarification:** repeated questions reveal a substantial learning problem with several distinct clarifications, mechanisms or failure cases worth revisiting together. More than three questions is a signal to examine depth, not an automatic split or a request to make one card per question.

## When to merge

- Keep a technique's small branches, closely coupled steps, derivations and limitations as Core subsections in the same card. For example, a brief introduction to CBOW and Skip-gram can stay inside Word2Vec.
- A short clarification or ambiguity resolved in **three or fewer user questions** stays with its parent concept. Count user follow-up questions about that issue, not assistant paragraphs or incidental question marks. Do not create a thin clarification card. This does not override a substantive different-domain prerequisite or independently important concept under the rules above.
- Examples, model/version figures and worked exercises belong in FYI. Keep the essential general lesson in Core. A Bayes derivation and a single diagnostic-test exercise fit in one card.
- Do not split merely because the session names multiple terms, has many headings, or yielded many checkpoint drafts. Recombine checkpoint fragments that explain the same idea; preserve every contributing checkpoint reference. If counts cannot be recovered after compaction, judge the surviving substance rather than inventing question counts.

## Consolidation before preview

For each candidate ask: would it be useful on its own, and would merging it lose a meaningful learning boundary? Merge small or overlapping candidates, preserve useful details and the user's clarifications, then remove self-links and update relationships to the surviving cards. Do not silently collapse unrelated existing vault cards or rename them; this consolidation concerns the proposed capture inventory.

Give each remaining split a short reason grounded in one of the boundaries above. “Related topic,” “another branch,” or “same session” is not sufficient. Keep the user's discussion order and number the final consolidated set. Link actual prerequisites, comparisons or applications without inventing relationships.

A tokenization session that develops ASCII/Unicode, byte-level BPE and a small token-count example will usually need a tokenization card and a character-encoding card, not a card for every encoding term or example. Put the token-count exercise and model vocabulary figures in FYI. Conversely, unrelated gardening and Unicode discussions deserve separate cards when both contain reusable knowledge; their shared session does not justify a link.

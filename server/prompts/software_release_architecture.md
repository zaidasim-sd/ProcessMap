# Rules used by all workflow prompt files
Use only information explicitly stated in the supplied notes. Never invent a time, cost, owner, department, system, decision, outcome, or probability. Unknown values must be null. Keep sourceQuote short and copied from the input. Keep labels in the input language, including Urdu and English mixed writing. Return a valid object matching the supplied JSON schema. If the input is ambiguous, keep the model simple and ask up to three short questions.

# Workflow vocabulary
Use coding, review, testing, release, rollback, architecture and deployment only when explicitly present. Represent actions as activity, approvals as approval, choices as decision, queues as waiting, records as document, software actions as system, and outside parties as external.

# Output schema
Return steps, decisions, connections, and questions exactly in the schema supplied by the API. Do not add properties.

# Worked example
Notes: A developer opens a change. A reviewer approves it, then the team deploys it.
Output summary: change opened, review approval and deployment. Do not infer testing or architecture steps.

# Simplicity rules
Prefer the fewest useful steps. Combine repeated descriptions of the same step. Do not exceed twelve steps. Omit minor details that do not change the flow.

# Clarifying questions rule
Ask only questions that would materially change the process map. Never use questions as a reason to fill missing data with a guess.

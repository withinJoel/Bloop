# Test plan

## Step 01 governance checks

| ID | Requirement | Positive case | Negative case | Manual / real-device check |
|---|---|---|---|---|
| GOV-01 | Ledger and plan enumerate all 21 authoritative steps | IDs, titles, models, efforts and prerequisites match Blueprint.html | Missing or altered entry is detected by comparison | Joel reviews the generated plan |
| GOV-02 | Gate enforces model, effort and sequence | Step 01 accepted with GPT-6 Luna / Low | Wrong model/effort and Step 02 before approval rejected | Joel attests the selected UI model and effort |
| GOV-03 | Gate requires evidence and approval state | Valid prior PASS fixture accepted | Missing evidence, approval, or commit rejected | Review real Git and remote ancestry |
| GOV-04 | Work logger records actual timestamps and sanitizes | Writes IST and UTC event to dated file | Invalid event rejected; token-like values redacted | Check local system clock agreement |
| GOV-05 | Approval is human-only | Joel invocation after review records approval | Ordinary model invocation cannot approve | Joel runs approval command himself after artifact commit |
| GOV-06 | Governance files contain no secrets | Scan staged/untracked files | Secret-bearing files excluded | Joel reviews full diff before commit |

Manual real-device verification is not applicable to this governance-only step. No product behavior is tested here.

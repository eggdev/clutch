# Build backlog: Linear showcase elements

Everything on https://better-design.com/design-systems/linear that the
install did not bring in. The registry (`registry/linear/all.json`) ships
the 251 base components, which are already ported. The showcase also
shows composed blocks and extra components that have no registry source,
so each one here is rebuilt as our own version from our design system
components, in effect-app.

Each row: id, what it does (the showcase's own line), source credit, and
a reference screenshot captured from the showcase (`reference/linear/`).
The credit column names where the showcase says the piece came from; check
that source's license before copying anything from it. Rebuilding from the
screenshot and description with our own components avoids that question.

Status: `todo`, `building`, `review`, `done`.

## How to build one

- A block lives in `src/components/blocks/<id>.ts` and is an Effect UI
  component made from `@/components/ui/*` (and `@/lib/icons`). A new
  standalone component or a variant goes in `src/components/ui/` like the
  ported ones. Read `CONVENTIONS.md` first.
- Its gallery demo is `src/gallery/demos/block-<id>.ts` (a component demo
  keeps the component's name), so it shows at `/gallery/block-<id>`.
- Match the reference's layout, spacing, type sizes, content and behavior
  (every control in the showcase line works: sliders recompute, buttons act,
  keyboard works). Colors come from the theme tokens (`bg-card`,
  `text-muted-foreground`, `border-border`...), never hex values copied from
  the screenshot, so a block follows whatever theme the app sets.
- The live section (`https://better-design.com/design-systems/linear#<id>`)
  shows the tabs, layouts and states the screenshot does not.
- Check it beside the reference with
  `node scripts/shot.mjs block-<id> reference/linear/blocks/<id>.png`
  and open the `-side.png` it writes. Typecheck with
  `node scripts/typecheck.mjs <files>`.
- Sample data is generic: no real people's details.

## 1. Linear signature pieces

The four Linear-specific previews at the top of the showcase.

| id | element | builds on | status | ref |
| :-- | :-- | :-- | :-- | :-- |
| `issue-tracker` | Issue Tracker: issue rows with key, title, status and assignee | table, badge, avatar, status-indicator | done | [ref](reference/linear/components/issue-tracker.png) |
| `project-overview` | Project Overview: in progress, in review and completed counts | card, stat-card | done | [ref](reference/linear/components/project-overview.png) |
| `priority-badges` | Priority Badges: urgent, high, medium, low | badge | done | [ref](reference/linear/components/priority-badges.png) |
| `cycle-progress` | Cycle Progress: cycle name, percent, days left, issues done | card, progress | done | [ref](reference/linear/components/cycle-progress.png) |

## 2. App blocks

Composed screens, grouped as on the showcase. Many have several layouts or
tabs on the live page; the screenshot shows the first one, so open the live
section (`#<id>`) before building.

### App layout (3)

| id | element | what it does | credit | status | ref |
| :-- | :-- | :-- | :-- | :-- | :-- |
| `sidebar` | Sidebar | Move through an app in four sidebar layouts, fold the sidebar to an icon rail and open it as a sheet on a phone. | https://github.com/ddoemonn/interior, https://github.com/keenthemes/reui, https://www.dqnamo.com/experiments/magnetic-drop-zone | done | [ref](reference/linear/blocks/sidebar.png) |
| `selection-toolbar` | Selection toolbar | Select requests on a waiting list and act on all of them at once from a bar that rises under the list. | better-design | done | [ref](reference/linear/blocks/selection-toolbar.png) |
| `search-results` | Search results | Search a clinic workspace, narrow the results by type and team, and read the chosen result beside the list. | better-design | done | [ref](reference/linear/blocks/search-results.png) |

### Sign in and onboarding (6)

| id | element | what it does | credit | status | ref |
| :-- | :-- | :-- | :-- | :-- | :-- |
| `login` | Sign in | Sign in with an emailed code, a password or a passkey, in five layouts including sign up. | better-design | done | [ref](reference/linear/blocks/login.png) |
| `magic-link` | Magic link sign-in | Ask for a sign-in link by email, fix a mistyped address, then open your inbox or resend. | better-design | done | [ref](reference/linear/blocks/magic-link.png) |
| `two-factor-setup` | Two-factor setup | Scan a code into an authenticator, confirm six digits and save backup codes before it turns on. | better-design | done | [ref](reference/linear/blocks/two-factor-setup.png) |
| `onboarding-illustration` | Onboarding tour | Step through four short screens whose drawing reshapes itself from a folder to a badge. | better-design | review | [ref](reference/linear/blocks/onboarding-illustration.png) |
| `multi-step-form` | Clinic setup form | Set up a clinic one decision at a time, with a stepper that keeps your progress. | better-design | done | [ref](reference/linear/blocks/multi-step-form.png) |
| `onboarding-survey` | Welcome survey | Answer three quick questions after sign-up and watch the workspace set itself up from the answers. | better-design | review | [ref](reference/linear/blocks/onboarding-survey.png) |

### Account and team (8)

| id | element | what it does | credit | status | ref |
| :-- | :-- | :-- | :-- | :-- | :-- |
| `settings-page` | Account settings | Move between profile, notification, security and billing settings, edit fields, and save every pending change at once. | better-design | review | [ref](reference/linear/blocks/settings-page.png) |
| `settings-command` | Searchable settings | Search the workspace settings from the header and jump straight to the row you need. | better-design | review | [ref](reference/linear/blocks/settings-command.png) |
| `security-settings` | Account security | Turn on two-factor sign-in step by step, change the password, and sign out devices you do not recognise. | better-design | done | [ref](reference/linear/blocks/security-settings.png) |
| `team-members` | Team members | Invite colleagues by email, change their roles and remove them, while the seat count keeps up. | better-design | review | [ref](reference/linear/blocks/team-members.png) |
| `invite-people` | Invite people | Pick colleagues or paste a list, check each address against your seats, and send the invites. | better-design | review | [ref](reference/linear/blocks/invite-people.png) |
| `team-directory` | Team directory | Search the clinic team, filter by group and open a person's profile to reach them. | better-design | review | [ref](reference/linear/blocks/team-directory.png) |
| `roles-permissions` | Roles and permissions | Decide what each role may do in a grid of permissions, then review and save the changes. | better-design | review | [ref](reference/linear/blocks/roles-permissions.png) |
| `profile-page` | Profile page | Read a practitioner's profile, star their projects and edit the profile in a side sheet. | better-design | review | [ref](reference/linear/blocks/profile-page.png) |

### Plans and payments (12)

| id | element | what it does | credit | status | ref |
| :-- | :-- | :-- | :-- | :-- | :-- |
| `pricing-calculator` | Plan calculator | Slide to your team size and billing period to see each plan's price and the one that fits. | better-design | done | [ref](reference/linear/blocks/pricing-calculator.png) |
| `usage-pricing` | Plan finder | Set your team and booking volume to get the cheapest plan and a line by line estimate. | better-design | done | [ref](reference/linear/blocks/usage-pricing.png) |
| `checkout-summary` | Order summary | Apply a promo code, watch the total update, and pay with a saved card. | better-design | done | [ref](reference/linear/blocks/checkout-summary.png) |
| `checkout-live` | Live checkout | Pick a plan, seats and add-ons while the order summary recomputes, then pay and get a receipt. | better-design | done | [ref](reference/linear/blocks/checkout-live.png) |
| `seat-manager` | Seat manager | Add or remove seats, see the prorated charge before you confirm, and manage pending invites. | better-design | done | [ref](reference/linear/blocks/seat-manager.png) |
| `credit-topup` | Credit top-up | Pick a credit pack or a custom amount, set auto top-up, and buy more reminder credits. | better-design | done | [ref](reference/linear/blocks/credit-topup.png) |
| `billing-overview` | Billing overview | Read the plan, card, usage and invoices, then switch plans or update the card in place. | better-design | done | [ref](reference/linear/blocks/billing-overview.png) |
| `usage-billing` | Usage and spend | Watch spend against the budget with a projection, set alert amounts, and upgrade when allowances run short. | better-design | done | [ref](reference/linear/blocks/usage-billing.png) |
| `spend-alert` | Budget alert | Set a monthly budget, drag the alert line on the spend bar, and choose who hears about it. | better-design | done | [ref](reference/linear/blocks/spend-alert.png) |
| `cancel-flow` | Cancel a plan | Give a reason, weigh an option that answers it, and cancel with a hold once you are sure. | better-design | done | [ref](reference/linear/blocks/cancel-flow.png) |
| `invoice-studio` | Invoice studio | Edit an invoice's lines and tax rate, watch the totals update, and save the draft. | better-design | done | [ref](reference/linear/blocks/invoice-studio.png) |
| `wallet-card` | Clinic wallet | Read a clinic's balance over a week, month or year, move money, and follow recent payments. | better-design | done | [ref](reference/linear/blocks/wallet-card.png) |

### Shop (5)

| id | element | what it does | credit | status | ref |
| :-- | :-- | :-- | :-- | :-- | :-- |
| `product-listing` | Product listing | Filter and sort a clinic uniform shop, then add a size to the bag from a card. | better-design | review | [ref](reference/linear/blocks/product-listing.png) |
| `product-detail` | Product detail | Swipe through a product's pictures, pick a finish and size, and add it to the bag. | better-design | review | [ref](reference/linear/blocks/product-detail.png) |
| `cart-drawer` | Shop with cart drawer | Add supplies to the cart, then change quantities, apply a code and check out in a side drawer. | better-design | review | [ref](reference/linear/blocks/cart-drawer.png) |
| `delivery-tracker` | Delivery tracker | Follow a supplies order from packing to the clinic door and contact the courier. | better-design | review | [ref](reference/linear/blocks/delivery-tracker.png) |
| `seat-map` | Seat map | Pick seats for a clinic workshop on a curved hall map and hold them while you check out. | better-design | review | [ref](reference/linear/blocks/seat-map.png) |

### Charts and data (21)

| id | element | what it does | credit | status | ref |
| :-- | :-- | :-- | :-- | :-- | :-- |
| `metrics-dashboard` | Metrics dashboard | Pick a range and a figure, read its trend against the period before, and see where it came from. | better-design | review | [ref](reference/linear/blocks/metrics-dashboard.png) |
| `kpi-drilldown` | KPI drilldown | Open one of four figures in place to see its trend against the period before and its split by clinic. | better-design | review | [ref](reference/linear/blocks/kpi-drilldown.png) |
| `metric-explorer` | Metric explorer | Scrub a weekly chart and pin one week, so every other week reads as a difference from it. | better-design | review | [ref](reference/linear/blocks/metric-explorer.png) |
| `revenue-explorer` | Revenue explorer | See recurring revenue split into new, expansion and churn, and zoom the range with a brush. | better-design | review | [ref](reference/linear/blocks/revenue-explorer.png) |
| `mrr-waterfall` | Revenue bridge | Follow revenue from the start of a period to its end, and open the accounts behind each move. | better-design | review | [ref](reference/linear/blocks/mrr-waterfall.png) |
| `cohort-retention` | Cohort retention | Read how many clinics still book each month after signup, as a shaded grid or as curves. | better-design | review | [ref](reference/linear/blocks/cohort-retention.png) |
| `usage-forecast` | Usage forecast | See when usage reaches the budget this period, and move the budget to test another limit. | better-design | review | [ref](reference/linear/blocks/usage-forecast.png) |
| `journey-flow` | Journey flow | Follow people from the booking page to the visit and see where each group leaves. | better-design | review | [ref](reference/linear/blocks/journey-flow.png) |
| `uptime-status` | Uptime status | Check each service over 90 days, its response time and the incidents behind every mark. | better-design | review | [ref](reference/linear/blocks/uptime-status.png) |
| `pivot-builder` | Pivot builder | Place fields in rows, columns, filters and values, and read the totals the table works out. | better-design | review | [ref](reference/linear/blocks/pivot-builder.png) |
| `choropleth-explorer` | Region map | Compare regions on a shaded map with a ranked list, then open one region's clinics. | better-design | review | [ref](reference/linear/blocks/choropleth-explorer.png) |
| `connected-scatter` | Connected scatter | Watch two measures move together month by month against a target zone. | better-design | review | [ref](reference/linear/blocks/connected-scatter.png) |
| `horizon-chart` | Horizon chart | Scan twelve daily series at once, each folded into bands above and below its average. | better-design | review | [ref](reference/linear/blocks/horizon-chart.png) |
| `account-health` | Account health | Read one account's score, renewal date and five signals, with a written summary and a next step. | better-design | review | [ref](reference/linear/blocks/account-health.png) |
| `market-terminal` | Market terminal | Follow a watchlist on a live candlestick chart, zoom into a range and place market or limit orders. | better-design | review | [ref](reference/linear/blocks/market-terminal.png) |
| `budget-variance` | Budget against actual | Compare each team's spend with its budget for a month, a quarter or the year, then open a team's lines. | better-design | review | [ref](reference/linear/blocks/budget-variance.png) |
| `small-multiples` | Small multiples | Compare weekly bookings at eight clinics in small charts that share one crosshair, a sort and a scale. | better-design | review | [ref](reference/linear/blocks/small-multiples.png) |
| `line-replay` | Day replay | Replay one day of visits to the booking page against a typical day and stop at each key moment. | better-design | review | [ref](reference/linear/blocks/line-replay.png) |
| `activity-terrain` | Activity terrain | Turn and zoom a 3D terrain of a week's hourly activity, fly in to one hour, or flatten it into a heatmap. | better-design | review | [ref](reference/linear/blocks/activity-terrain.png) |
| `revenue-globe` | Revenue globe | Watch clinic payments fly to the head office on a spinning globe, pick a city, or replay the day on the timeline. | better-design | review | [ref](reference/linear/blocks/revenue-globe.png) |
| `customer-galaxy` | Customer galaxy | Group every account into clusters by plan, region, health or industry, then fly in and step through the largest ones. | better-design | review | [ref](reference/linear/blocks/customer-galaxy.png) |

### AI and agents (28)

| id | element | what it does | credit | status | ref |
| :-- | :-- | :-- | :-- | :-- | :-- |
| `ai-inline-edit` | Inline rewrite | Select sentences in a document, ask for a rewrite, and accept or reject each streamed change. | better-design | building | [ref](reference/linear/blocks/ai-inline-edit.png) |
| `research-run` | Research run | Watch the assistant plan and run its searches, then read a cited answer and check each claim against its source. | better-design | building | [ref](reference/linear/blocks/research-run.png) |
| `ai-insight-card` | Explained figure | Ask a figure why it moved and read the reason and its three drivers as they stream in. | better-design | building | [ref](reference/linear/blocks/ai-insight-card.png) |
| `catch-up` | Catch up digest | Pick a range, let the assistant read your tools, and work through the ranked updates it streams in. | better-design | building | [ref](reference/linear/blocks/catch-up.png) |
| `ai-feature-launch` | Feature launch card | Take a short looping tour of a new assistant feature, then turn it on for your workspace or try it. | better-design | building | [ref](reference/linear/blocks/ai-feature-launch.png) |
| `ai-search-bar` | Search with answers | Search patients, bookings and guides as you type, and ask for a short cited answer above the results. | better-design | building | [ref](reference/linear/blocks/ai-search-bar.png) |
| `ai-setup-wizard` | Assistant setup | Connect sources, choose how the assistant behaves, and test it with a patient question before you publish it. | better-design | building | [ref](reference/linear/blocks/ai-setup-wizard.png) |
| `call-insights` | Call insights | Step through the flagged moments of a sales call, play each quote, and tick off next steps to lower the deal risk. | better-design | building | [ref](reference/linear/blocks/call-insights.png) |
| `lead-scoring` | Lead scoring | Sort and rescore inbound clinic leads, open one to see why it scored as it did, and send it to the sales tool. | better-design | building | [ref](reference/linear/blocks/lead-scoring.png) |
| `ai-chat` | Assistant chat | Ask the clinic assistant a question, watch the reply stream in, then edit, retry, rate or stop it. | better-design | building | [ref](reference/linear/blocks/ai-chat.png) |
| `ai-composer` | Prompt box | Write a request with commands, mentions and files, pick a model and effort, and send it. | better-design | building | [ref](reference/linear/blocks/ai-composer.png) |
| `ai-answer` | Cited answer | Read an answer laid out like an article, check each citation against its source, and regenerate, rate or share it. | better-design | building | [ref](reference/linear/blocks/ai-answer.png) |
| `model-picker` | Model picker | Pick the model and effort the assistant uses, and compare its context size and sample prices. | better-design | building | [ref](reference/linear/blocks/model-picker.png) |
| `model-arena` | Model arena | Send one prompt to two hidden models, vote for the better answer, then see who wrote each. | better-design | building | [ref](reference/linear/blocks/model-arena.png) |
| `prompt-studio` | Prompt studio | Edit a reminder prompt with variable chips, run it on a test case, and promote a version to production. | better-design | building | [ref](reference/linear/blocks/prompt-studio.png) |
| `document-extract` | Document extraction | Read typed fields off a supplier invoice, see where each value came from on the page, and confirm or accept them. | better-design | building | [ref](reference/linear/blocks/document-extract.png) |
| `agent-memory` | Assistant memory | Review what the assistant remembers about you, then edit, forget, filter or add notes, and choose whether it may use them. | better-design | building | [ref](reference/linear/blocks/agent-memory.png) |
| `ai-side-panel` | Page assistant | Ask about a page or a selected passage, review each proposed edit as a word diff, then apply it or undo it. | better-design | building | [ref](reference/linear/blocks/ai-side-panel.png) |
| `agent-run` | Agent run | Follow one agent through a task step by step, open any step, and approve its change before it writes. | better-design | todo | [ref](reference/linear/blocks/agent-run.png) |
| `agent-tasks` | Background tasks | Describe a task, start an agent on it, and watch each task move from queued to ready for review. | better-design | todo | [ref](reference/linear/blocks/agent-tasks.png) |
| `agent-approvals` | Approval queue | Read what an agent wants to do and why, edit its arguments, then approve or deny each request. | better-design | todo | [ref](reference/linear/blocks/agent-approvals.png) |
| `agent-routines` | Scheduled routines | Turn scheduled agents on or off, change when they run, and start a run by hand. | better-design | todo | [ref](reference/linear/blocks/agent-routines.png) |
| `agent-orchestrator` | Lead and workers | Set how many workers run at once, start the plan, and follow each worker until the summary is ready. | better-design | todo | [ref](reference/linear/blocks/agent-orchestrator.png) |
| `mcp-servers` | Tool servers | Connect the servers that give an agent its tools and switch tools off to stay inside the context budget. | better-design | todo | [ref](reference/linear/blocks/mcp-servers.png) |
| `knowledge-base` | Knowledge base | Check how each source file is indexed, then ask a question and see which passages come back. | better-design | todo | [ref](reference/linear/blocks/knowledge-base.png) |
| `eval-suite` | Evaluation run | Run the test cases on a new version, compare its score with the current one, and triage what got worse. | better-design | todo | [ref](reference/linear/blocks/eval-suite.png) |
| `agent-builder` | Agent builder | Name an agent, write its instructions, pick its tools and files, then test it in a chat before you publish. | better-design | todo | [ref](reference/linear/blocks/agent-builder.png) |
| `agent-gallery` | Agent gallery | Search ready-made agents by team, preview a sample run, and install one into a workspace. | better-design | todo | [ref](reference/linear/blocks/agent-gallery.png) |

### Developer tools (6)

| id | element | what it does | credit | status | ref |
| :-- | :-- | :-- | :-- | :-- | :-- |
| `api-keys` | API keys | Create a scoped key, copy its secret once, and revoke keys nobody uses. | better-design | review | [ref](reference/linear/blocks/api-keys.png) |
| `webhooks` | Webhooks | Watch each endpoint's deliveries, inspect a payload, and retry a failed one. | better-design | review | [ref](reference/linear/blocks/webhooks.png) |
| `integrations` | Integrations | Search the tools a clinic uses, filter them, and connect one in place. | better-design | review | [ref](reference/linear/blocks/integrations.png) |
| `env-variables` | Environment variables | Set each key per environment, import a .env file, and compare environments. | better-design | review | [ref](reference/linear/blocks/env-variables.png) |
| `domain-verify` | Custom domain | Add a booking domain, copy its DNS records, and check them until it goes live. | better-design | review | [ref](reference/linear/blocks/domain-verify.png) |
| `webhook-tester` | Webhook tester | Edit a test payload, send it to an endpoint, and read the signed response. | better-design | review | [ref](reference/linear/blocks/webhook-tester.png) |

### Help and support (6)

| id | element | what it does | credit | status | ref |
| :-- | :-- | :-- | :-- | :-- | :-- |
| `activity-feed` | Activity feed | Follow what the team did today, filter by kind, open an event and mark everything read. | better-design | review | [ref](reference/linear/blocks/activity-feed.png) |
| `inbox-triage` | Inbox triage | Work through a clinic inbox from the keyboard: open, archive, snooze and undo. | better-design | review | [ref](reference/linear/blocks/inbox-triage.png) |
| `support-conversation` | Support conversation | Reply to a support agent, attach a picture, and resolve the thread once it is fixed. | better-design | review | [ref](reference/linear/blocks/support-conversation.png) |
| `support-widget` | Help launcher | Open help from the corner of an app page, search articles, read one or chat with the team. | better-design | review | [ref](reference/linear/blocks/support-widget.png) |
| `help-center` | Help centre | Search the help centre, browse a topic and read an article with an outline that follows you. | better-design | review | [ref](reference/linear/blocks/help-center.png) |
| `feature-voting` | Idea voting | Vote on ideas, sort them, and post a new one after checking for ones that look the same. | better-design | review | [ref](reference/linear/blocks/feature-voting.png) |

### Projects and planning (10)

| id | element | what it does | credit | status | ref |
| :-- | :-- | :-- | :-- | :-- | :-- |
| `release-readiness` | Release checklist | Tick off the checks for a release, then start the rollout once nothing is left. | better-design | done | [ref](reference/linear/blocks/release-readiness.png) |
| `goal-tracker` | Team goals | Step through quarters of goals and check in on a key result to move its bar. | better-design | done | [ref](reference/linear/blocks/goal-tracker.png) |
| `availability-picker` | Meeting time picker | Pick a day and a time slot that suits everyone invited, then confirm it. | better-design | done | [ref](reference/linear/blocks/availability-picker.png) |
| `project-board` | Sprint board | Move tasks between four stages with arrow buttons and watch the sprint fill up. | better-design | done | [ref](reference/linear/blocks/project-board.png) |
| `week-calendar` | Week calendar | Draw, move and stretch clinic visits on a week grid, and switch between week, day and agenda views. | better-design | done | [ref](reference/linear/blocks/week-calendar.png) |
| `kanban-board` | Kanban board | Drag cards between columns with live limits, or lift and move them with the keyboard. | https://github.com/ddoemonn/interior, https://github.com/keenthemes/reui, https://www.dqnamo.com/experiments/magnetic-drop-zone | done | [ref](reference/linear/blocks/kanban-board.png) |
| `gantt-timeline` | Project timeline | Drag task bars to move or stretch them, and watch the arrows and group bars follow. | better-design | done | [ref](reference/linear/blocks/gantt-timeline.png) |
| `smart-scheduler` | Meeting finder | Describe a meeting in one sentence, compare three ranked times, and send the invite. | better-design | done | [ref](reference/linear/blocks/smart-scheduler.png) |
| `task-breakdown` | Goal planner | Turn a goal into a streamed task plan, reorder it, and check the ship date against the deadline. | better-design | done | [ref](reference/linear/blocks/task-breakdown.png) |
| `feedback-board` | Request board | Filter clinic requests by status, vote on them, read the comments and post a new one. | better-design | done | [ref](reference/linear/blocks/feedback-board.png) |

### Media and motion (4)

| id | element | what it does | credit | status | ref |
| :-- | :-- | :-- | :-- | :-- | :-- |
| `media-player` | Media player | Play, pause, seek and skip through a playlist of waiting room tracks, by pointer or keyboard. | better-design | review | [ref](reference/linear/blocks/media-player.png) |
| `layout-morph` | Layout morph | Switch a gallery of rooms between six layouts and watch the cards fly into place, then open one into its detail. | better-design | review | [ref](reference/linear/blocks/layout-morph.png) |
| `exploded-view` | Exploded view | Scroll to take a phone screen apart into its five layers, with each layer labelled and given focus in turn. | better-design | review | [ref](reference/linear/blocks/exploded-view.png) |
| `semantic-zoom` | Semantic zoom | Fly into a map of teams, projects and tasks, where each level's detail appears once it is large enough to read. | better-design | review | [ref](reference/linear/blocks/semantic-zoom.png) |

## 3. Components not in the registry

Single components the showcase shows that the install did not include.

| id | component | credit | status | ref |
| :-- | :-- | :-- | :-- | :-- |
| `magnetic-drop-zone` | Magnetic drop zone | https://www.dqnamo.com/experiments/magnetic-drop-zone | todo | [ref](reference/linear/components/magnetic-drop-zone.png) |
| `advanced-model-selector` | Advanced model selector | https://www.dqnamo.com/experiments/model-selector | todo | [ref](reference/linear/components/advanced-model-selector.png) |
| `gooey-dropdown` | Gooey Dropdown | https://www.bakai.me/lab | todo | [ref](reference/linear/components/gooey-dropdown.png) |
| `wheel-picker` | Wheel Picker | https://chanhdai.com | todo | [ref](reference/linear/components/wheel-picker.png) |
| `slide-to-unlock` | Slide to Unlock | https://chanhdai.com | todo | [ref](reference/linear/components/slide-to-unlock.png) |
| `filter-builder` | Filter builder | https://github.com/keenthemes/reui | todo | [ref](reference/linear/components/filter-builder.png) |
| `data-grid` | Data grid | https://github.com/keenthemes/reui | todo | [ref](reference/linear/components/data-grid.png) |
| `event-calendar` | Event calendar | https://github.com/keenthemes/reui | todo | [ref](reference/linear/components/event-calendar.png) |
| `gantt-chart` | Gantt chart | https://github.com/keenthemes/reui | todo | [ref](reference/linear/components/gantt-chart.png) |
| `pipeline-board` | Pipeline Board | https://www.bakai.me/lab | todo | [ref](reference/linear/components/pipeline-board.png) |
| `shimmering-text` | Shimmering Text | https://chanhdai.com | todo | [ref](reference/linear/components/shimmering-text.png) |
| `text-flip` | Text Flip | https://chanhdai.com | todo | [ref](reference/linear/components/text-flip.png) |
| `github-stars` | GitHub Stars | https://github.com/shadcn-ui/ui | todo | [ref](reference/linear/components/github-stars.png) |
| `holo-sticker` | Holo Sticker | https://github.com/jal-co/holosticker | todo | [ref](reference/linear/components/holo-sticker.png) |
| `scroll-fade-list` | Scroll fade list | https://www.dqnamo.com/experiments/scroll-fade-list | todo | [ref](reference/linear/components/scroll-fade-list.png) |
| `apple-hello` | Apple Hello | https://chanhdai.com | todo | [ref](reference/linear/components/apple-hello.png) |
| `scramble-text` | Scramble text | https://www.dqnamo.com/experiments/scramble-text | todo | [ref](reference/linear/components/scramble-text.png) |
| `animated-signature` | Animated signature | https://www.dqnamo.com/experiments/signature | todo | [ref](reference/linear/components/animated-signature.png) |
| `logo-trace-loader` | Logo trace loader | https://www.dqnamo.com/experiments/logo-trace-loader | todo | [ref](reference/linear/components/logo-trace-loader.png) |
| `studio-member-chart` | Studio Member Chart | https://www.bakai.me/lab | todo | [ref](reference/linear/components/studio-member-chart.png) |
| `studio-plan-donut` | Studio Plan Donut | https://www.bakai.me/lab | todo | [ref](reference/linear/components/studio-plan-donut.png) |
| `studio-payments-chart` | Studio Payments Chart | https://www.bakai.me/lab | todo | [ref](reference/linear/components/studio-payments-chart.png) |

## 4. Variants of installed components

Styles the showcase shows for components we already have. Each is a variant
or a gallery demo of the existing component, not a new component.

| id | variant | of | status | ref |
| :-- | :-- | :-- | :-- | :-- |
| `input-with-icons` | Input with Icons | `input-group` | todo | [ref](reference/linear/components/input-with-icons.png) |
| `checkbox-cards` | Checkbox Cards | `checkbox` | todo | [ref](reference/linear/components/checkbox-cards.png) |
| `radio-cards` | Radio Cards | `radio-group` | todo | [ref](reference/linear/components/radio-cards.png) |
| `badge-with-dots` | Badge with Dots | `badge` | todo | [ref](reference/linear/components/badge-with-dots.png) |
| `progress-sizes` | Progress Sizes | `progress` | todo | [ref](reference/linear/components/progress-sizes.png) |
| `tabs-underline` | Tabs – Underline | `tabs` | todo | [ref](reference/linear/components/tabs-underline.png) |
| `accordion-bordered` | Accordion – Bordered | `accordion` | todo | [ref](reference/linear/components/accordion-bordered.png) |
| `accordion-flush` | Accordion – Flush | `accordion` | todo | [ref](reference/linear/components/accordion-flush.png) |
| `card-stats` | Card – Stats | `card` | todo | [ref](reference/linear/components/card-stats.png) |
| `card-horizontal` | Card – Horizontal | `card` | todo | [ref](reference/linear/components/card-horizontal.png) |
| `card-media` | Card – Media | `card` | todo | [ref](reference/linear/components/card-media.png) |
| `alert-with-icons` | Alert with Icons | `alert` | todo | [ref](reference/linear/components/alert-with-icons.png) |
| `icon-toolbar` | Icon Toolbar | `toggle-group` | todo | [ref](reference/linear/components/icon-toolbar.png) |

## Review notes

Left from building, to close before a block moves to `done`:

- Shared: several blocks keep their own copies of lucide icons (`_billing.ts`,
  `_plans-icons.ts`, `_planner.ts`, `_board-kit.ts`, `_clinic-ui.ts`): move
  them into `@/lib/icons` once no agent is building.
- Shared: the showcase's orange is a redder coral than Tailwind `orange-400`
  (person colors in `_planner.ts`, `_account` hues, batch-1 blocks). Pick one
  coral value and use it everywhere. Same for green: the reference is softer
  than `green-400` (`_auth-ui.ts` logo, `multi-step-form`).
- `ui/checkbox`: a controlled `"indeterminate"` settles as checked, so
  `roles-permissions` draws its own checkboxes for mixed group rows. Compare
  with the React original (Radix keeps `checked="indeterminate"` controlled);
  if the port differs, fix it and switch `roles-permissions` back.
- `profile-page`: the banner sun is `red-400/60`, pinker than the reference.
- `inbox-triage`: the sonner toast's Undo action renders white. Compare the
  ported toast action with the React original under the Linear theme; fix the
  port if it differs. The reference also has a footer Undo link.
- `help-center`: hero and topic spacing about 7px tighter than the reference.
- `onboarding-survey`: no animated height change when the panel swaps.
- `settings-page`: `<label for="settings-page-tz">` does not reach the
  timezone trigger, because `trigger({ attrs: { id } })` is overwritten. Pass
  `id: "settings-page-tz"` as a `Select` option (supported since the polish
  pass) and drop the trigger `attrs`.
- `product-listing`: the price range is a block-local slider. The ported
  `ui/slider` takes several values (Radix-style `value: [min, max]`); switch to
  it if it renders a thumb per value, otherwise say why.
- `cart-drawer`: uses the viewport-wide `Sheet`; the reference's drawer is
  clipped to the shop panel. Decide whether the demo should contain it.
- Developer tools blocks: `Effect.sleep` commands simulate network latency
  (connect, retry, send). There is no backend in the gallery, so this is
  sample behavior; a real app swaps in the request.
- Chart shells (from the chart blocks; `_metrics.ts` works around each):
  the time-series shell's y domain is always `[0, max * 1.1]` (add a
  `yDomain`); the shell and `ChartBrush` have no keyboard path or ARIA
  (`ChartBridge` fills in, so a chart cannot use both); `XAxis` cannot show
  only start, middle and end labels; `AreaChartProps` omits `yScaleDomainMax`.
  Check each against the React originals before changing the ports.
- `ui/slider`: no way to label the thumb (`media-player` sets `aria-label`
  and `aria-valuetext` imperatively). Radix passes `aria-label` through to
  the thumb; add the same option to the port.
- Effect UI patcher: numeric SVG attribute values dropped on patch (see
  CONVENTIONS.md). Reduce to a minimal repro; if it is in `effect/ui`, report
  it upstream and keep the string rule.
- `CandlestickChart`: no volume pane and no slot for children outside the
  plot (`market-terminal` overlays both).
- `revenue-globe`: the land is a coarse hand-drawn outline; no world geometry
  in the repo. A small bundled world TopoJSON (e.g. world-atlas 110m) would
  fix it.

# Requirement check

| Requirement | Where | Verified by |
|---|---|---|
| MERN full stack | `server/`, `client/` | API tests on a real MongoDB 8.0 |
| AI integration | `shared/chatbot.js`, `shared/forecast.js`, `server/src/assistant.js` | unit tests |
| LLM fallback with a real key | `server/src/assistant.js` | **Not verified** (tested with a stand-in only) |
| Testing | `server/test`, `client/test`, `e2e/` | all pass |
| Demonstration | README script, hosted preview | browser run |
| Regex validation | `shared/validation.js` (client and server) | unit, component, API, browser |
| Responsive screen | `client/src/styles.css` | 390 px and 1280 px browser checks |
| DOM HTML methods | `toast.js`, `useThree.js`, `Chatbot.jsx`, `Station3D.jsx` | component and browser tests |
| Hooks, React | `hooks/index.js` and components | browser run |
| Events and event handling | pointer, wheel, keyboard, form, socket | browser run (chat keys, forms, socket); drag and zoom by hand |
| UI/UX design | `client/src` | screenshots |
| Chatbot with 3D animation | `Chatbot.jsx`, `Bot3D.jsx` | browser run |
| 3D real-time monitoring | `Station3D.jsx`, `LineMap.jsx`, `simulator.js`, Socket.IO | browser run |
| Deployment | `Dockerfile`, `docker-compose.yml`, `render.yaml` | **Not run**: needs your hosting account; Docker image not built here |
| CI | `.github/workflows/ci.yml` | **Not run**: needs a GitHub repo |

| Real station network | `shared/metro.js` | names/order from public pages; fares and distances estimated |

Not covered: content of the Shodhganga thesis (only its file list was supplied), real sensor hardware, payments.

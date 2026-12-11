import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { describe, it } from "vitest";
import { coreReleaseRoot, runCoreRegression } from "./core-release-test-utils";

// Local Core fixtures assert provider output and persisted state; no live credentials or models.
function regression(summary: string, file: string, title: RegExp, minimumPassed = 1): void {
	it(summary, () => runCoreRegression(file, title, minimumPassed), 20_000);
}

const ai = "packages/ai/test";
const utils = "packages/utils/test";
const catalog = "packages/catalog/test";

describe.skipIf(!coreReleaseRoot)("candidate Core runtime deltas inherited by Desktop", () => {
	regression(
		"keeps Google plan-less sign-ins and revokes grants on disconnect",
		`${ai}/google-ai-ultra-oauth.test.ts`,
		/a sign-in without the plan scope stays signed in|signing out revokes the refresh token|Gemini refusing a token for missing scopes/,
		3,
	);
	regression(
		"gates Google plan requests by the requested model allowance",
		`${ai}/google-ai-ultra-usage.test.ts`,
		/gates a request on its own model's allowance and ranks by it/,
	);
	regression(
		"keeps local OAuth credentials across concurrent broker clients",
		`${ai}/auth-broker-local-providers.test.ts`,
		/parallel clients keep a local login when the first client spends its refresh token/,
	);
	regression(
		"does not disable credentials rotated by another broker client",
		`${ai}/auth-broker-refresher.test.ts`,
		/does not disable a credential a peer rotated during the refresh/,
	);
	regression(
		"routes a reset account when follow-up usage is throttled",
		`${ai}/auth-storage-claude-reset.test.ts`,
		/does not carry a spent reset forward|routes to the reset account when the post-reset usage refresh is throttled/,
		2,
	);
	regression(
		"honors shared Retry-After and disabled usage polling",
		`${ai}/auth-storage-usage-cache.test.ts`,
		/reuses an account's report whether callers|holds every account on the endpoint after a 429|with polling off, serves the last known report/,
		3,
	);
	regression(
		"merges image generation and edit extraBody fields",
		`${ai}/openai-images.test.ts`,
		/merges compat.extraBody into generations and JSON edit bodies/,
	);
	regression(
		"preserves live Antigravity turns across history elision and large tool results",
		`${ai}/antigravity-cli-reconcile.test.ts`,
		/resumes the live conversation after omp prunes|resumes after shaking assistant text|moves text over agy's MCP inline limit/,
		3,
	);
	regression(
		"prices Antigravity usage and rejects oversized replays before starting",
		`${ai}/antigravity-cli-host.test.ts`,
		/rejects an oversized UTF-8 replay|prices a turn's reported usage|hands parallel MCP calls/,
		3,
	);
	regression(
		"releases idle Antigravity transports without losing conversations",
		`${ai}/antigravity-cli-host.test.ts`,
		/stops the transport on the idle timer|does not arm the idle timer while a tool call is parked/,
		2,
	);
	regression(
		"reports Kiro credits while leaving absent token counts unknown",
		`${ai}/kiro-stream.test.ts`,
		/records billed credits and marks token counts unknown/,
	);
	regression(
		"retains completed Copilot replies and records missing billing frames",
		`${ai}/github-copilot-ai-credits.test.ts`,
		/records a terminal zero-credit frame|marks a finished reply without a valid billing frame|keeps a finished reply when the response body fails/,
		3,
	);
	regression(
		"retries transient HTML and malformed Gemini replies before output",
		`${ai}/provider-transient-retry-html.test.ts`,
		/retries Cloudflare 524 HTML pages|retries pre-output Gemini MALFORMED_RESPONSE|retries code-only ECONNRESET fetch failures|strips HTML boilerplate in OpenAI and Anthropic/,
		4,
	);
	regression(
		"reports provider retry metadata before waiting",
		`${ai}/anthropic-retry.test.ts`,
		/reports a 529 retry to onProviderRetry before waiting/,
	);
	regression(
		"keeps GLM reasoning on both bundled and aliased endpoints",
		`${ai}/openai-completions-compat.test.ts`,
		/is sent to GLM 4.7 on the standard Z.AI endpoint|is sent for a local alias whose wire model is GLM 4.7|is sent to Zhipu's bundled coding endpoint/,
		3,
	);
	regression(
		"keeps text accompanying OpenRouter Gemini tool results",
		`${ai}/openrouter-gemini-neon-tool-result-fold.test.ts`,
		/folds user text that directly follows a tool result|wraps each input_text part/,
		2,
	);
	regression(
		"does not replay unsigned foreign reasoning to Claude",
		`${ai}/anthropic-cursor-unsigned-thinking-replay.test.ts`,
		/does not emit unsigned thinking blocks|preserves unclassified direct-API structured reasoning/,
		2,
	);
	regression(
		"explains missing tool arguments without leaking in-band blocks",
		`${ai}/tool-argument-coercion.test.ts`,
		/lists every parameter with its requirement when a call misses|required field with no empty choice/,
		2,
	);
	regression(
		"recovers immediately from deterministic reasoning template crashes",
		`${ai}/openai-reasoning-effort-fallback.test.ts`,
		/strips the kwargs effort on the first 5xx template render crash/,
	);
	regression(
		"keeps prototype-like question IDs in native judgments",
		`${ai}/judgment-decisions-proto.test.ts`,
		/keeps a __proto__ question id as an own answer key/,
		2,
	);
	regression(
		"uses Muse and Savant wire-exact effort ladders",
		`${catalog}/opencode-provider.test.ts`,
		/serves the free Savant SKU's wire-exact|gives Go and Zen Muse Ember discovery/,
		2,
	);
	regression(
		"never borrows metrics from a different dated snapshot",
		`${catalog}/catalog-metrics-index.test.ts`,
		/a dated snapshot fills only fields|an explicitly dated id never inherits/,
		2,
	);
	regression(
		"reads DeepSeek snapcompact archives through text lineage rules",
		`${catalog}/deepseek-v41-flash.test.ts`,
		/DeepSeek's V4.0 Flash aliases read a snapcompact archive as text/,
	);
	regression(
		"runs short local recall embeddings without padded windows",
		"packages/mnemopi/test/local-embedding-padding.test.ts",
		/local embeddings run each text at its own token length/,
	);
	regression(
		"bounds recall graph links and preserves the strongest links during pruning",
		"packages/mnemopi/test/graph-link-cap.test.ts",
		/links each new memory to at most the cap|keeps the strongest links when more candidates|bounds a related-memory walk|compaction keeps each source's strongest links|compaction resumes from its cursor/,
		5,
	);
	regression(
		"does not traverse artifact checkout symlink loops during stats sync",
		"packages/stats/test/sync-serial.test.ts",
		/skips `local\/` artifact checkouts and their symlink loops/,
	);
	regression(
		"delivers SSE keep-alives only to observers, never as model events",
		`${utils}/stream.test.ts`,
		/reports keep-alive comments to the observer as comment frames/,
	);
	regression(
		"reports HTTP retry attempts without forwarding callback options",
		`${utils}/fetch-retry.test.ts`,
		/reports each retry to onRetry without forwarding it to fetch/,
	);
	regression(
		"preserves SVG element case for serialized read output",
		`${utils}/dom.test.ts`,
		/keeps the case of camel-case SVG element names/,
	);
	regression(
		"reads kept snapcompact text and honors deployment image budgets",
		"packages/snapcompact/test/snapcompact.test.ts",
		/reads the archive's whole kept source as text|applies the configured fallback only to hosts no rule budgets/,
		2,
	);
	regression(
		"publishes partial tool JSON before any completed tool call",
		`${ai}/openai-completions-streaming-partial-args.test.ts`,
		/publishes each call's raw argument JSON as it streams/,
	);
	regression(
		"preserves Bedrock reasoning summaries and encrypted replay separately",
		`${ai}/bedrock-ergo-reasoning.test.ts`,
		/streams readable summary text as a thinking block|replays only the encrypted form when a turn has both summary/,
		2,
	);
	regression(
		"forwards Anthropic cache breakpoints through compatible gateways",
		`${ai}/openai-completions-compat.test.ts`,
		/anchors Anthropic cache_control on the trailing tool result/,
	);
	regression(
		"recovers OAuth turns after optional Anthropic beta headers are refused",
		`${ai}/anthropic-resumption.test.ts`,
		/withholds the betas a 400 names as unexpected until the credential rotates/,
	);
	regression(
		"exchanges broker versions without discarding recorded client usage",
		`${ai}/auth-broker-wire.test.ts`,
		/versions travel both ways: a differing broker warns once/,
	);
	regression(
		"classifies oversized gateway requests as context overflow",
		`${ai}/error-id.test.ts`,
		/classifies a 400 read body failed as context overflow/,
	);
	regression(
		"retries stalls without treating caller cancellation as retryable",
		`${ai}/register-builtins.test.ts`,
		/fails a hung request as a retriable stall|still reports a caller abort as aborted/,
		2,
	);
	regression(
		"preserves provider-specific Kiro reasoning wire values",
		`${ai}/kiro-stream.test.ts`,
		/thinking off reaches Kiro as the advertised off value/,
	);
	regression(
		"prewarming disarms abort after the response body ends",
		`${ai}/cowork-fetch-cancellation.test.ts`,
		/disarms the abort signal once the response has ended/,
	);
	regression(
		"reranks idle Anthropic pins without abandoning healthy active keys",
		`${ai}/auth-storage-codex-selection.test.ts`,
		/re-ranks a session pinned to a now-worse account after >1h|keeps the pinned account after idle when siblings rank equal/,
		2,
	);
	regression(
		"uses lifetime-only cache-write counts in Responses usage",
		`${ai}/usage-attribution.test.ts`,
		/prefers .* for cacheWrite/,
		2,
	);
	regression(
		"resolves catalog-driven snapcompact geometry including Devin Gemini",
		"packages/snapcompact/test/snapcompact.test.ts",
		/resolves whole family shapes|lets a model's configured shape replace|draws every Gemini 4 line in 8on22-bw at 2048px/,
		3,
	);
	regression(
		"rebuilds Cursor direct-mode tools without changing Pi call identities",
		`${ai}/cursor-external-tool-executor.test.ts`,
		/scopes direct-mode x-cursor-agent-allowed-tools|replays non-native pi-agent calls as CallDynamicTool/,
		2,
	);
	regression(
		"continues a turn cut by a planning loop without dropping context",
		`${ai}/thinking-loop.test.ts`,
		/cuts the planning and continues with all of it and a tool-call reminder/,
	);
	regression(
		"reclaims idle extracted addons without deleting builds in use",
		"packages/natives/test/embed-native.test.ts",
		/prunes idle builds' extractions|keeps another build's addon while that build is starting/,
		2,
	);
	regression(
		"moves usage-billed Anthropic seats before exhausting their reserve",
		`${ai}/auth-storage-account-reclaim.test.ts`,
		/moves a warm pin off a usage-billed seat|blocks a usage-billed seat whose Extra Usage is exhausted/,
		2,
	);
	regression(
		"recovers foreign encrypted reasoning refused by Bedrock gateways",
		`${ai}/openai-responses-stale-encrypted-reasoning.test.ts`,
		/drops the refused blobs on the retry after a Bedrock gateway's refusal|surfaces a second refusal after exactly one retry/,
		2,
	);
	regression(
		"retains Bifrost's actual provider route for judgment accounting",
		`${ai}/judgment.test.ts`,
		/records the model Bifrost reports serving in place of the sent selector/,
	);
	regression(
		"hides Cursor reasoning without stripping K3 replay content",
		`${ai}/cursor-server-records.test.ts`,
		/keeps Claude thinking blocks empty|keeps Kimi K3 thinking, which its history replays from content/,
		2,
	);
	regression(
		"enforces Spotlight upload admission without forwarding oversized bodies",
		`${ai}/auth-gateway-spotlight.test.ts`,
		/accepts exactly 32 MiB and refuses one extra byte without forwarding|relays a 1.3 MB/,
		4,
	);
	regression(
		"treats Mistral model_length as a length stop",
		`${ai}/openai-completions-error-finish-reason.test.ts`,
		/maps native finish reason model_length to length/,
	);
	regression(
		"prices Google plan usage at the corresponding Gemini list rate",
		`${catalog}/generated-policies.test.ts`,
		/prices Google AI Ultra plan rows at Gemini API list prices/,
	);
	regression(
		"keeps Gemini tool reasoning signatures across compatible Copilot turns",
		`${ai}/openai-completions-thought-signature.test.ts`,
		/round-trips a function-level thought_signature|preserves extra_content, function.thought_signature/,
		2,
	);
	regression(
		"heals GLM argument boundaries without merging adjacent values",
		`${ai}/inband-tools.test.ts`,
		/GLM value-closer healing/,
		5,
	);
	regression(
		"serves extension quota through registered usage adapters",
		`${ai}/auth-storage-usage-cache.test.ts`,
		/refetches when an extension replaces its adapter|keeps a gateway config key out/,
		2,
	);
	regression(
		"exposes external credentials to model discovery without persisting them",
		"packages/coding-agent/test/model-discovery.test.ts",
		/Codex discovery tags an account a credential source lends after discovery landed/,
	);
	regression(
		"materializes bundled OpenRouter Claude compatibility without reasoning replay noise",
		`${catalog}/build.test.ts`,
		/builds OpenRouter pseudo-API models, bundled ones included/,
	);
	regression(
		"keeps local Qwen thinking policy on bundled and aliased discovery",
		`${catalog}/build.test.ts`,
		/routes built-in and aliased llama discovery through the same persisted Qwen policy/,
	);
	regression(
		"keeps XML document conversion working on Bun XML",
		"packages/coding-agent/test/pptx-converter.test.ts",
		/renders slides in presentation order/,
	);
	regression(
		"keeps native Gemma tokenization behavior across all encodings",
		"packages/natives/test/native.test.ts",
		/round-trips every Encoding through the local addon/,
	);
	regression(
		"publishes curated QwenCloud plan limits before discovery",
		`${catalog}/alibaba-token-plan.test.ts`,
		/bundles curated capabilities before dynamic discovery|discovers subscribed chat models from the native models endpoint/,
		2,
	);
	regression(
		"broadcasts settled collaboration compaction state",
		"packages/coding-agent/test/collab/host-no-peer-gate.test.ts",
		/re-arms state broadcast when auto_compaction_end|sends the settled snapshot when compaction starts/,
		2,
	);
	regression(
		"restarts collaboration transcript cursors after rewrite",
		"packages/coding-agent/test/collab/transcript-rewrite.test.ts",
		/shows every record after a prune rewrites|shows a rewrite that keeps the size/,
		2,
	);
	regression(
		"retains executed program names on active and completed tool progress",
		"packages/coding-agent/test/tray.test.ts",
		/highlights one slow invocation as the Tape clock advances/,
	);
	regression(
		"cancels native background jobs independently and reads their output by line",
		"packages/coding-agent/test/native-shell-job-transport.test.ts",
		/cancels a disowned nohup unit during another native run/,
	);
	regression(
		"preserves stdio gateway routing and binary response bytes",
		`${ai}/auth-gateway-stdio.test.ts`,
		/answers in completion order by id, rejects malformed lines and waits for requests in flight/,
	);
	it("keeps agent cache feature paths below their explicit agent root", async () => {
		const script = `import assert from 'node:assert/strict'; import { join } from 'node:path'; import { tmpdir } from 'node:os'; import { getAgentCacheDir, getTinyModelsCacheDir, getDocumentConversionCacheDir } from './packages/utils/src/dirs.ts'; const agent = join(tmpdir(), 'release-cache-root'); const cache = getAgentCacheDir(agent); assert.equal(cache, join(agent, 'cache')); assert.equal(getTinyModelsCacheDir(agent), join(cache, 'tiny-models')); assert.equal(getDocumentConversionCacheDir(agent), join(cache, 'document-conversions'));`;
		await promisify(execFile)("bun", ["--no-env-file", "-e", script], { cwd: coreReleaseRoot, timeout: 5_000 });
	});
	it("resolves new plan, image and free catalog routes through the public model API", async () => {
		const script = `import assert from 'node:assert/strict'; import { getBundledModel } from './packages/catalog/src/models.ts'; import { buildModel } from './packages/catalog/src/build.ts'; for (const id of ['gemini-4-hydrogen','gemini-4-neon','gemini-4-carbon','gemini-3.5-flash-lite']) { const m = getBundledModel('google-ai-ultra', id); assert.equal(m.api, 'google-interactions'); assert.equal(m.contextWindow, 1048576); assert.equal(m.reasoning, true); } for (const [provider,id] of [['google','gemini-nano-banana-3'],['openrouter','google/gemini-nano-banana-3'],['antigravity-cli','gemini-nano-banana-3']]) { const m = getBundledModel(provider,id); assert.equal(m.id,id); assert.equal(m.kind,'image'); } const free = getBundledModel('opencode-go','muse-ember-1.1-free'); assert.equal(free.api,'openai-responses'); for (const id of ['gemini-4-argon','gemini-4-argon-contributor']) { const m = buildModel({ ...getBundledModel('google','gemini-4-argon'), provider:'opencode-go', id, baseUrl:'https://opencode.ai/zen/go/v1' }); assert.equal(m.imageModel, 'gemini-nano-banana-3'); }`;
		await promisify(execFile)("bun", ["--no-env-file", "-e", script], { cwd: coreReleaseRoot, timeout: 5_000 });
	});
	regression(
		"routes discovered Savant through the gateway Responses policy",
		`${catalog}/opencode-provider.test.ts`,
		/opencode-go serves the free Savant SKU/,
	);
	it("distinguishes archive shape metadata and PNG edge before reusing frames", async () => {
		const script = `import assert from 'node:assert/strict'; import { archiveInShape, geometry, SHAPES } from './packages/snapcompact/src/snapcompact.ts'; const shape = SHAPES.openai; const header = Buffer.alloc(24); Buffer.from([137,80,78,71,13,10,26,10]).copy(header); header.write('IHDR',12,'latin1'); header.writeUInt32BE(shape.frameSize,16); const frame = { ...geometry(shape), variant:shape.variant, lineRepeat:shape.lineRepeat, columns:shape.columns, stopwordDim:shape.stopwordDim, detail:shape.imageDetail, data:header.toString('base64'), mimeType:'image/png' }; const archive = { frames:[frame] }; assert.equal(archiveInShape(archive,shape,undefined),true); assert.equal(archiveInShape({frames:[{...frame,cols:frame.cols-1}]},shape,undefined),false); header.writeUInt32BE(shape.frameSize+8,16); assert.equal(archiveInShape({frames:[{...frame,data:header.toString('base64')}]},shape,undefined),false);`;
		await promisify(execFile)("bun", ["--no-env-file", "-e", script], { cwd: coreReleaseRoot, timeout: 5_000 });
	});
	it("releases a closed edit session's resolver while the session stays reachable", async () => {
		const script = `import assert from 'node:assert/strict'; import { setImmediate } from 'node:timers/promises'; import { EditSession, EditStore } from './packages/natives/native/index.js'; const policy = {cwd:process.cwd(),mode:'hashline',allowFuzzy:false,fuzzyThreshold:1,enforceSeenLines:false,maxColumns:0,blockAutoGenerated:false,planActive:false,urlSchemes:[],urlAliasSchemes:[],planWritableRoots:[],homeDir:process.cwd(),rawInput:true}; let resolver = async () => ({path:'unused'}); const weak = new WeakRef(resolver); const session = new EditSession(new EditStore(),policy,null,resolver); resolver = null; session.close(); let collected = false; for(let i=0;i<30;i++){ await setImmediate(); Bun.gc(true); if(!weak.deref()){collected=true;break;} } assert.equal(collected,true); session.close();`;
		await promisify(execFile)("bun", ["--no-env-file", "-e", script], { cwd: coreReleaseRoot, timeout: 5_000 });
	});
	it("copies doubled-slash worktree paths and repeats shell temporary redirections", async () => {
		const script = String.raw`import assert from 'node:assert/strict'; import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises'; import { join } from 'node:path'; import { tmpdir } from 'node:os'; import { spawnSync } from 'node:child_process'; import { Shell } from './packages/natives/native/index.js'; const dir = await mkdtemp(join(tmpdir(),'release-shell-path-')); try { assert.equal(spawnSync('git',['init','-q',dir]).status,0); await mkdir(join(dir,'source')); await writeFile(join(dir,'source','value'),'kept'); const shell = new Shell(); for(let i=0;i<2;i++){ const result = await shell.run({cwd:dir,command:'cp -R ./source// ./copy'+i+'; cat <<EOF > heredoc'+i+'\n'+ 'x'.repeat(70000)+'\nEOF\ncat <(printf substitution) > subst'+i}); assert.equal(result.exitCode,0); assert.equal(await readFile(join(dir,'copy'+i,'value'),'utf8'),'kept'); assert.equal((await readFile(join(dir,'heredoc'+i),'utf8')).length,70001); assert.equal(await readFile(join(dir,'subst'+i),'utf8'),'substitution'); } } finally {await rm(dir,{recursive:true,force:true});}`;
		await promisify(execFile)("bun", ["--no-env-file", "-e", script], { cwd: coreReleaseRoot, timeout: 8_000 });
	});
	it("applies sloppy embedded Find edits while ignoring a trailing incomplete Find", async () => {
		const script = String.raw`import assert from 'node:assert/strict'; import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { Settings } from './packages/coding-agent/src/config/settings.ts'; import { EditTool } from './packages/coding-agent/src/edit/index.ts'; import { toolSession } from './packages/coding-agent/test/helpers/Ucodingagen27.ts'; const dir=await mkdtemp(join(tmpdir(),'release-sloppy-')); try { const file=join(dir,'a.ts'); await writeFile(file,'before\n«\nvalue = 1\n'); const settings=await Settings.loadIsolated({cwd:dir,agentDir:join(dir,'agent'),inMemory:true,overrides:{'edit.enforceSeenLines':false}}); const session=toolSession(dir,{settings}); const result=await new EditTool(session,'sloppy').execute('release-find',{input:'*** Edit File: a.ts\n*** Find all\nbefore\n«\nvalue = ⟪1│2⟫\n*** Find\ncontext'}); assert.notEqual(result.isError,true,JSON.stringify(result)); assert.equal(await readFile(file,'utf8'),'before\n«\nvalue = 2\n'); } finally {await rm(dir,{recursive:true,force:true});}`;
		await promisify(execFile)("bun", ["--no-env-file", "-e", script], { cwd: coreReleaseRoot, timeout: 8_000 });
	});
	it("permits another SQLite writer while unlock and rekey await the vault", async () => {
		// Load the store only after installing the isolated vault seam; static imports would bind real vault functions.
		const script = String.raw`import assert from 'node:assert/strict'; import { mock } from 'bun:test'; import { Database } from 'bun:sqlite'; import { mkdtemp, rm } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import * as real from './packages/ai/src/auth/credential-cipher.ts'; let entered, gate; const pause = async () => { entered.resolve(); await gate.promise; }; mock.module('./packages/ai/src/auth/credential-cipher.ts',()=>({...real,loadCredentialCipher:async()=>{await pause();return new real.CredentialCipher(new Uint8Array(32).fill(1));},storeCredentialMasterKey:async key=>{await pause();return new real.CredentialCipher(key);},readCredentialMasterKey:async()=>null})); const {SqliteAuthCredentialStore}=await import('./packages/ai/src/auth/sqlite-credential-store.ts'); const dir=await mkdtemp(join(tmpdir(),'release-vault-')); const db=new Database(join(dir,'store.db')); const store=new SqliteAuthCredentialStore(db); const writer=new Database(join(dir,'store.db')); writer.run('PRAGMA busy_timeout=0'); writer.run('CREATE TABLE probe (value TEXT)'); try { for(const action of [()=>store.unlock({encrypt:true}),()=>store.rekey(new Uint8Array(32).fill(2))]) { entered=Promise.withResolvers(); gate=Promise.withResolvers(); const pending=action(); await entered.promise; writer.run('INSERT INTO probe VALUES (?)',['written while vault pending']); assert.equal(writer.query('SELECT count(*) AS n FROM probe').get().n,1); gate.resolve(); await pending; writer.run('DELETE FROM probe'); } } finally {writer.close();store.close();await rm(dir,{recursive:true,force:true});}`;
		await promisify(execFile)("bun", ["--no-env-file", "-e", script], { cwd: coreReleaseRoot, timeout: 8_000 });
	});
	it("generates and edits Antigravity images over a real ACP subprocess and cleans its files", async () => {
		// Dynamic loading deliberately binds the public image API to a subprocess-only ACP fixture seam.
		const script = String.raw`import assert from 'node:assert/strict'; import {mock} from 'bun:test'; import {mkdtemp,writeFile,readFile,rm,access} from 'node:fs/promises'; import {tmpdir} from 'node:os'; import {join} from 'node:path'; import {ClientSideConnection,ndJsonStream} from '@oh-my-pi/pi-utils/acp'; import * as acp from './packages/ai/src/providers/antigravity-cli/acp.ts'; const dir=await mkdtemp(join(tmpdir(),'release-acp-image-')); const log=join(dir,'calls.jsonl'); const fixture=join(dir,'fixture.mjs'); const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a3ioAAAAASUVORK5CYII='; await writeFile(fixture, ["import {createInterface} from 'node:readline';","import {mkdir,writeFile,appendFile,readFile} from 'node:fs/promises';","import {join} from 'node:path';","const [root,log,png]=process.argv.slice(2); const id='12345678-1234-4234-8234-123456789abc';", "for await(const line of createInterface({input:process.stdin})){const m=JSON.parse(line); let result={}; if(m.method==='initialize')result={protocolVersion:1,agentCapabilities:{}}; if(m.method==='session/new')result={sessionId:id}; if(m.method==='session/prompt'){const text=m.params.prompt[0].text; const paths=[...text.matchAll(/([A-Za-z]:[^\"\\n]*input-1\\.png)/g)]; const input=join(process.cwd(),'input-1.png'); let bytes=null;try{bytes=(await readFile(input)).toString('base64')}catch{} await appendFile(log,JSON.stringify({cwd:process.cwd(),root,text,input:bytes})+'\\n'); await mkdir(join(root,'antigravity-cli','brain',id),{recursive:true}); await writeFile(join(root,'antigravity-cli','brain',id,'image.png'),Buffer.from(png,'base64')); result={stopReason:'end_turn'};} if(m.id!==undefined)console.log(JSON.stringify({jsonrpc:'2.0',id:m.id,result}));}"] .join('\n'));
		const gemini=join(dir,'gemini'); mock.module('./packages/ai/src/providers/antigravity-cli/binary.ts',()=>({agyGeminiDir:()=>gemini,resolveAgyBinary:async()=>process.execPath})); mock.module('./packages/ai/src/providers/antigravity-cli/acp.ts',()=>({...acp,spawnAgyAcp:launch=>{const child=Bun.spawn([process.execPath,fixture,launch.geminiDir,log,png],{cwd:launch.cwd,stdin:'pipe',stdout:'pipe',stderr:'inherit'}); const input=new WritableStream({async write(chunk){child.stdin.write(chunk);await child.stdin.flush();}}); const connection=new ClientSideConnection(()=>({requestPermission:()=>({outcome:{outcome:'cancelled'}}),sessionUpdate:launch.onUpdate}),ndJsonStream(input,child.stdout)); return {connection,exited:child.exited,close:()=>child.kill()};}})); try { const {generateAntigravityCliImage}=await import('./packages/ai/src/images/antigravity-cli.ts'); const apiKey=JSON.stringify({token:'fixture',refreshToken:'fixture-refresh',expiresAt:Date.now()+3600000,email:'fixture@example.invalid'}); for(const edit of [false,true]){ const result=await generateAntigravityCliImage({provider:'antigravity-cli',id:'fixture'},{prompt:'make fixture',...(edit?{inputImages:[{data:png,mimeType:'image/png'}]}:{})},{apiKey}); assert.deepEqual(result.images,[{data:png,mimeType:'image/png'}]); } const calls=(await readFile(log,'utf8')).trim().split('\n').map(JSON.parse); assert.equal(calls.length,2); assert.equal(calls[0].input,null); assert.equal(calls[1].input,png); assert.match(calls[1].text,/ImagePaths/); for(const call of calls){await assert.rejects(access(call.cwd));await assert.rejects(access(join(call.root,'antigravity-cli','brain','12345678-1234-4234-8234-123456789abc')));} } finally {await rm(dir,{recursive:true,force:true});}`;
		await promisify(execFile)("bun", ["--no-env-file", "-e", script], { cwd: coreReleaseRoot, timeout: 8_000 });
	});
	it("places relative TempDir prefixes under the system temporary directory", async () => {
		const script = `import assert from 'node:assert/strict'; import { tmpdir } from 'node:os'; import { dirname, resolve } from 'node:path'; import { TempDir } from './packages/utils/src/temp.ts'; const a = TempDir.createSync('release-prefix-'); const b = await TempDir.create('release-prefix-'); try { assert.equal(resolve(dirname(a.path())), resolve(tmpdir())); assert.equal(resolve(dirname(b.path())), resolve(tmpdir())); } finally { await a.remove(); await b.remove(); }`;
		await promisify(execFile)("bun", ["--no-env-file", "-e", script], { cwd: coreReleaseRoot, timeout: 5_000 });
	});
	regression(
		"accepts a complete JSON tool object followed only by surplus closers",
		`${utils}/json-parse.test.ts`,
		/recovers final JSON from/,
		12,
	);
	regression(
		"ignores ANSI delimiters when lexing Markdown emphasis and links",
		`${utils}/marked.test.ts`,
		/ignores delimiters inside ANSI escape sequences when matching emphasis and links/,
	);
	regression(
		"keeps Unicode line separators inside a single journal record",
		`${utils}/json.test.ts`,
		/keeps an event with U\+0085\/U\+2028\/U\+2029 whole/,
	);
});

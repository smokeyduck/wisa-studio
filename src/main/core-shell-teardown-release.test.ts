import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { describe, it } from "vitest";
import pin from "../../sidecar-source.json";
import { coreReleaseRoot, stopFixtureDaemon } from "./core-release-test-utils";

const exec = promisify(execFile);
const unix = process.platform === "linux" || process.platform === "darwin";

// These are native consumer proofs, not substitutes for the pipe worker tests.
// Run on the platform whose source-built addon is in the verified Core checkout.
describe.skipIf(!coreReleaseRoot || !unix)("Core Unix shell teardown release consumers", () => {
	for (const scenario of [
		"executor-eval",
		"executor-loop-condition",
		"eval",
		"loop-quit",
		"service-pipe",
		"service-pty",
	] as const) {
		it(`${scenario}: the real TERM-resistant child is gone before teardown returns`, async () => {
			const root = resolve(coreReleaseRoot!);
			const system = Object.fromEntries(
				Object.entries(process.env).filter(([key]) => /^(PATH|SYSTEMROOT|WINDIR|COMSPEC|PATHEXT|LANG)$/i.test(key)),
			);
			const { stdout } = await exec("git", ["-C", root, "rev-parse", "HEAD"], { env: system, timeout: 5_000 });
			assert.equal(stdout.trim(), process.env.WISA_RELEASE_CORE_SHA ?? pin.commit);
			assert.ok(
				(await stat(join(root, "packages/natives/native", `pi_natives.${process.platform}-${process.arch}.node`)))
					.size > 0,
			);
			const home = await mkdtemp(join(tmpdir(), "wisa-shell-teardown-"));
			const env = {
				...system,
				HOME: home,
				USERPROFILE: home,
				NO_COLOR: "1",
				OMP_DAEMON_DIR: join(home, "d"),
				PI_TEST_SESSION_OWNERS_DIR: join(home, "owners"),
			};
			const module = (file: string) => JSON.stringify(pathToFileURL(join(root, file)).href);
			const test = join(home, "consumer.test.ts");
			try {
				await writeFile(
					test,
					`
import { it, expect } from "bun:test";
import * as path from "node:path";
import { createModeHarness } from ${module("packages/coding-agent/test/helpers/tcodingagen19.ts")};
import { SessionManager } from ${module("packages/coding-agent/src/session/session-manager.ts")};
import { EvalTool } from ${module("packages/coding-agent/src/tools/eval.ts")};
import { executeBash, drainAbortedShells, releaseShellSessions } from ${module("packages/coding-agent/src/exec/bash-executor.ts")};
import { startService, stopService, serviceLogs } from ${module("packages/coding-agent/src/launch/services.ts")};
import { waitFor } from ${module("packages/coding-agent/test/fixtures/daemon-harness.ts")};
const scenario=${JSON.stringify(scenario)};
it("native consumer teardown", async()=>{
 const h=await createModeHarness({sessionManager:d=>SessionManager.inMemory(d)});
 const controller=new AbortController(); let pid=0;
 const file=path.join(process.env.HOME,"child.pid");
 const command=\`/bin/sh -c 'trap "" TERM HUP INT; echo $$ > "$1"; exec /bin/sleep 60' sh '\${file}'\`;
 const toolSession={cwd:h.dir,hasUI:false,settings:h.session.settings,getSessionId:()=>h.session.sessionId,getSessionFile:()=>null,getSessionSpawns:()=>null};
 const gone=()=>{expect(pid).toBeGreaterThan(1);let error;try{process.kill(pid,0)}catch(e){error=e}expect(error).toMatchObject({code:"ESRCH"});};
 const ready=async()=>{await waitFor(()=>Bun.file(file).exists(),"TERM-resistant child ready",3000);pid=Number((await Bun.file(file).text()).trim());expect(pid).toBeGreaterThan(1);};
 try {
  if(scenario.startsWith("executor-")){
   const namespace=scenario.slice("executor-".length);
   const pending=executeBash(command,{cwd:h.dir,sessionKey:namespace+":"+h.session.sessionId,signal:controller.signal,timeout:10000});
   await ready();controller.abort();expect((await pending).cancelled).toBe(true);
   await drainAbortedShells(h.session.sessionId);gone();releaseShellSessions(h.session.sessionId);
  } else if(scenario==="eval"){
   const evalTool=new EvalTool(toolSession);
   const initialized=await evalTool.execute("release-init",{language:"js",code:"print('ready')",timeout:10});expect(initialized.isError).not.toBe(true);
   const run=evalTool.execute("release-eval",{language:"js",code:"await sh("+JSON.stringify(command)+")",timeout:10},controller.signal).then(result=>({result}),error=>({error:String(error)}));
   await Promise.race([ready(),run.then(value=>{throw new Error("Eval settled before child ready: "+JSON.stringify(value))})]);controller.abort();const settled=await run;expect(settled).toMatchObject({result:{isError:true}});expect(JSON.stringify(settled)).toContain("interrupted while shell() ran");await h.session.dispose();gone();
  } else if(scenario==="loop-quit"){
   h.mode.loopCondition={command,until:false};h.mode.loopModeEnabled=true;h.mode.loopPrompt="keep going";
   void h.mode.getUserInput();await ready();
   // Real host quit: the outer supervisor checks ESRCH after the process exits.
   await h.mode.shutdown({cancellable:false});throw new Error("real quit unexpectedly returned");
  } else {
   const pty=scenario==="service-pty";
   await startService(toolSession,{name:"release-child",command:"if [ -t 0 ]; then echo tty-ready; else echo pipe-ready; fi; "+command,pty});
   await ready();expect(await serviceLogs(toolSession,"release-child")).toContain(pty?"tty-ready":"pipe-ready");
   await stopService(toolSession,"release-child");gone();
  }
  await Bun.write(path.join(process.env.HOME,"asserted"),"ESRCH");
 } finally {
  controller.abort();await h.dispose();if(pid)try{process.kill(pid,"SIGKILL")}catch{}
 }
},15000);
`,
				);
				const result = await exec("bun", ["--no-env-file", "test", test], {
					cwd: root,
					env,
					timeout: 20_000,
					killSignal: "SIGKILL",
				});
				const pid = Number((await readFile(join(home, "child.pid"), "utf8")).trim());
				assert.ok(pid > 1);
				assert.throws(() => process.kill(pid, 0), { code: "ESRCH" });
				if (scenario !== "loop-quit") {
					assert.equal(await readFile(join(home, "asserted"), "utf8"), "ESRCH");
					assert.match(`${result.stdout}\n${result.stderr}`, /\b1 pass\b/);
				}
			} finally {
				await stopFixtureDaemon(root, env);
				await rm(home, { recursive: true, force: true, maxRetries: 5 });
			}
		}, 25_000);
	}
});

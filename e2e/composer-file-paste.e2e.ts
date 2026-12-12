import { spawn } from "node:child_process";
import { once } from "node:events";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { expect, test } from "@playwright/test";
import { _electron as electron } from "playwright";
import { appProfilePaths } from "../src/shared/profile-paths";

test("pastes native Windows file selections into composer attachment cards", async () => {
	test.skip(process.platform !== "win32", "Windows FileDrop clipboard proof requires Windows.");
	const profile = await fs.mkdtemp(path.join(os.tmpdir(), "wisa-file-paste-"));
	const project = path.join(profile, "project");
	const { userData } = appProfilePaths(profile, false);
	const done = path.join(profile, "clipboard-done");
	const names = ["Báo cáo tháng 12.pdf", "budget.xlsx", "source.ts", "archive.zip", "drawing.svg"];
	await fs.mkdir(project);
	await fs.mkdir(userData, { recursive: true });
	await fs.writeFile(path.join(userData, "prefs.json"), JSON.stringify({ language: "en", firstRunComplete: true }));
	for (const name of names)
		await fs.writeFile(
			path.join(project, name),
			name.endsWith("svg") ? '<svg xmlns="http://www.w3.org/2000/svg"/>' : "local paste fixture",
		);
	const env = Object.fromEntries(
		Object.entries(process.env).filter(
			(entry): entry is [string, string] =>
				entry[1] !== undefined && !/^(OMP_|PI_|WISA_|ELECTRON_RUN_AS_NODE$)/i.test(entry[0]),
		),
	);
	Object.assign(env, {
		WISA_PROFILE_ROOT: profile,
		OMP_SIDECAR: "source",
		OMP_SIDECAR_CLI: path.resolve("e2e/sidecar-fixture.ts"),
		OMP_BUNDLED_OMP: path.resolve("resources/omp.exe"),
	});
	const app = await electron.launch({ args: [path.resolve("."), project], env });
	let clipboard: ReturnType<typeof spawn> | undefined;
	let clipboardExit: Promise<unknown> | undefined;
	try {
		const page = await app.firstWindow();
		const composer = page.locator(".omp-composer-box textarea");
		await expect(composer).toBeEditable();
		await expect(page.locator("[data-model-picker-trigger]")).toContainText("Local fixture");
		const script = `
Add-Type -AssemblyName System.Windows.Forms
$backup = New-Object System.Windows.Forms.DataObject
$current = [System.Windows.Forms.Clipboard]::GetDataObject()
if ($current) { foreach ($format in $current.GetFormats($false)) { $backup.SetData($format, $false, $current.GetData($format, $false)) } }
try {
  $files = New-Object System.Collections.Specialized.StringCollection
  foreach ($file in (ConvertFrom-Json $env:WISA_TEST_FILES)) { [void]$files.Add($file) }
  [System.Windows.Forms.Clipboard]::SetFileDropList($files)
  Write-Output 'clipboard-ready'
  $deadline = [DateTime]::UtcNow.AddSeconds(45)
  while (!(Test-Path -LiteralPath $env:WISA_TEST_DONE) -and [DateTime]::UtcNow -lt $deadline) { Start-Sleep -Milliseconds 50 }
} finally { [System.Windows.Forms.Clipboard]::SetDataObject($backup, $true) }
`;
		clipboard = spawn("powershell.exe", ["-NoProfile", "-STA", "-NonInteractive", "-Command", script], {
			env: {
				...process.env,
				WISA_TEST_FILES: JSON.stringify(names.map(name => path.join(project, name))),
				WISA_TEST_DONE: done,
			},
		});
		clipboardExit = once(clipboard, "exit");
		let output = "";
		clipboard.stdout?.on("data", data => {
			output += String(data);
		});
		clipboard.stderr?.on("data", data => {
			output += String(data);
		});
		await expect.poll(() => output).toContain("clipboard-ready");
		await composer.fill("Review these files");
		await composer.press("Control+v");
		const cards = page.locator(".omp-composer-box [data-file-attachment]");
		await expect(cards).toHaveCount(names.length);
		for (const name of names) await expect(cards.getByText(name, { exact: true })).toBeVisible();
		await expect(composer).toHaveValue("Review these files");
		await composer.press("Control+v");
		await expect(cards).toHaveCount(names.length);
		await page.screenshot({ path: "test-results/composer-file-paste.png" });
		await composer.press("Enter");
		await expect(cards).toHaveCount(0);
		const response = await page.evaluate(() => window.omp.rpc.getMessages());
		expect(response.success).toBe(true);
		const transcript = JSON.stringify(response);
		for (const name of names) expect(transcript).toContain(name);
		const imageSize = await app.evaluate(({ clipboard, nativeImage }) => {
			clipboard.writeImage(nativeImage.createFromBitmap(Buffer.from([0, 0, 255, 255]), { width: 1, height: 1 }));
			return clipboard.readImage().getSize();
		});
		expect(imageSize).toEqual({ width: 1, height: 1 });
		await composer.press("Control+v");
		await expect(page.locator(".omp-composer-box img[alt='attachment 1']")).toBeVisible();
		await expect(cards).toHaveCount(0);
		await expect(composer).toHaveValue("");
	} finally {
		await fs.writeFile(done, "done");
		if (clipboardExit) await clipboardExit;
		const exited = once(app.process(), "exit");
		await app.evaluate(({ app }) => app.exit(0));
		await exited;
		await fs.rm(profile, { recursive: true, force: true });
	}
});

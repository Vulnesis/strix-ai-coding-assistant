/**
 * The CLI was renamed from `vulnetix` to `vulnesis` (restarting at v0.0.1),
 * with no `vulnetix` shim. A hook or a skill that still runs `vulnetix` fails
 * with "command not found", and a skill whose allowed-tools grants
 * `Bash(vulnetix:*)` is denied the command it needs.
 *
 * Stored identifiers keep the old name and are not checked here: the plugin
 * id, `.vulnetix/` paths, `VULNETIX_*` variables, `vulnetix_*` MCP tools and
 * `--provider vulnetix`.
 *
 * Run with `just test`.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;

test("every plugin hook runs the vulnesis CLI", () => {
	const { hooks } = JSON.parse(readFileSync(join(root, "vulnetix/hooks/hooks.json"), "utf8"));
	const commands = Object.values(hooks).flatMap((groups) =>
		groups.flatMap((g) => g.hooks.map((h) => h.command)),
	);
	assert.ok(commands.length > 0);
	for (const command of commands) {
		assert.equal(command, "vulnesis agent hook");
	}
});

test("no skill grants or runs the old vulnetix command", () => {
	const skillsDir = join(root, "skills");
	for (const name of readdirSync(skillsDir)) {
		let text;
		try {
			text = readFileSync(join(skillsDir, name, "SKILL.md"), "utf8");
		} catch {
			continue;
		}
		assert.doesNotMatch(text, /Bash\(vulnetix:/, `${name}: allowed-tools must grant Bash(vulnesis:*)`);
		assert.doesNotMatch(text, /(^|[\s`(])vulnetix (vdb|scan|agent|auth|license|triage|secrets|sast|iac|containers|upload|env)\b/m, `${name}: runs vulnetix`);
	}
});

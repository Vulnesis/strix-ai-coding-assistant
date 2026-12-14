/**
 * The CLI was renamed from `vulnetix` to `vulnesis` (restarting at v0.0.1),
 * with no `vulnetix` shim. A hook or a skill that still runs `vulnetix` fails
 * with "command not found", and a skill whose allowed-tools grants
 * `Bash(vulnetix:*)` is denied the command it needs.
 *
 * The CLI's own names moved with it: its variables are `VULNESIS_*` and its
 * state (capabilities.yaml, memory.yaml, credentials.json) lives in
 * `.vulnesis/`. A skill that reads `.vulnetix/capabilities.yaml` finds nothing,
 * and a `VULNETIX_*` variable is ignored, so both are checked below.
 *
 * Stored identifiers keep the old name and are not checked here: the plugin
 * id, `vulnetix_*` MCP tools, `--provider vulnetix`, and the fixture repo's
 * own `.vulnetix/expected.json`.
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

// Every Markdown and JSON file an agent reads: the skills, the plugin's agents
// and the top-level guides.
function agentFacingFiles() {
	const out = ["README.md", "AGENTS.md", "_system.md"].map((f) => join(root, f));
	const walk = (dir) => {
		for (const entry of readdirSync(dir, { withFileTypes: true })) {
			const path = join(dir, entry.name);
			if (entry.isDirectory()) walk(path);
			else if (/\.(md|json)$/.test(entry.name)) out.push(path);
		}
	};
	walk(join(root, "skills"));
	walk(join(root, "vulnetix", "agents"));
	return out;
}

test("skills read the CLI's state from .vulnesis/", () => {
	for (const path of agentFacingFiles()) {
		const text = readFileSync(path, "utf8").replaceAll(".vulnetix/expected.json", "");
		assert.doesNotMatch(text, /\.vulnetix\//, `${path}: the CLI keeps its state in .vulnesis/`);
	}
});

test("skills name only VULNESIS_ variables, except to say the old ones are ignored", () => {
	for (const path of agentFacingFiles()) {
		for (const line of readFileSync(path, "utf8").split("\n")) {
			if (/VULNETIX_/.test(line)) {
				assert.match(line, /VULNETIX_\*` names are ignored/, `${path}: ${line.trim()}`);
			}
		}
	}
});

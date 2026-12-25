/**
 * Integration test against the real polyv-live-cli dist build.
 * Skipped automatically when the CLI has not been built yet (fresh checkout
 * without `pnpm --filter polyv-live-cli build`), so `pnpm -r test` stays green.
 */

import fs from 'fs';
import path from 'path';
import { loadCliTree, collectLeaves, collectTreeStats, sourceExemptCommandNames } from './load-cli';
import { buildManifest } from './manifest';
import { TOOL_NAME_PREFIX } from './naming';

const distCommands = path.join(__dirname, '..', '..', 'cli', 'dist', 'commands');
const cliDistAvailable = fs.existsSync(distCommands);

const describeIfBuilt = cliDistAvailable ? describe : describe.skip;

describeIfBuilt('real CLI tree (dist)', () => {
  it('builds the expected tree shape: 41 top-level groups / 778 nodes / 609 leaves / depth 4', () => {
    const tree = loadCliTree();
    const stats = collectTreeStats(tree.program);
    expect(stats.topLevelCommands).toBe(41);
    expect(stats.treeNodes).toBe(778);
    expect(stats.leafTools).toBe(609);
    expect(stats.maxDepth).toBe(4);
    // every node carries a non-empty description (778/778; Story 1 surveyed 728 before
    // channel label, channel booking and ai video-produce download added 6 nodes,
    // then channel seminar-record get|update added 3, then channel enroll-record get added 2,
    // then channel enroll-setting get added 2, then channel booking stats added 1,
    // then channel record-file list added 2, then channel record-file outline list added 2,
    // then interaction subscribe save|list added 3, then chat speak-summary added 1,
    // then chat speak-times added 1, then interaction subscribe running added 1,
    // then chat online-user-count added 1, then interaction subscribe remove added 1,
    // then chat robot virtual-booking-update added 1, then user viewer-level get added 2,
    // then user package-resource get added 2, then user info-collection list|get|binding-list added 4,
    // then user info-collection submission-list added 1, then user live-calendar list added 2,
    // then channel category list|create|delete added 4, then channel category update-name|update-rank added 2, then channel watch-qr-code added 1,
    // then platform anchor wechat-bind-qr-code added 1, then channel start-url added 1,
    // then chat censor ai-update added 1, then channel subtitle client-enabled-update added 1, then statistics invalid-viewlog added 1)
    const leaves = collectLeaves(tree.program);
    for (const { command, commandPath } of leaves) {
      expect(command.description()).toBeTruthy();
      expect(commandPath.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('includes the documented 4-level path example', () => {
    const leaves = collectLeaves(loadCliTree().program);
    const paths = leaves.map(leaf => leaf.commandPath.join(' '));
    expect(paths).toContain('account api playback list');
  });

  it('mirrors the CLI source-exempt command set', () => {
    expect([...sourceExemptCommandNames()].sort()).toEqual(['account', 'auth', 'config', 'use']);
  });
});

describeIfBuilt('real manifest (dist)', () => {
  it('produces 609 unique mcp_polyv_ tools with --source never in any inputSchema', () => {
    const manifest = buildManifest(loadCliTree(), '2026-11-07T00:00:00.000Z');
    expect(manifest.formatVersion).toBe('1');
    expect(manifest.tools).toHaveLength(609);

    const names = new Set<string>();
    for (const tool of manifest.tools) {
      expect(tool.name.startsWith(TOOL_NAME_PREFIX)).toBe(true);
      expect(names.has(tool.name)).toBe(false);
      names.add(tool.name);
      expect(tool.inputSchema.properties.source).toBeUndefined();
      expect(tool.inputSchema.required).not.toContain('source');
      expect(tool.description.length).toBeGreaterThan(0);
    }

    // spot checks
    const byName = new Map(manifest.tools.map(tool => [tool.name, tool]));
    expect(byName.get('mcp_polyv_channel_list')).toBeDefined();
    expect(byName.get('mcp_polyv_watch_condition_set')).toBeDefined();
    expect(byName.get('mcp_polyv_account_api_playback_list')).toMatchObject({ sourceExempt: true });

    const verbTotals = manifest.stats.toolsByVerbClass;
    expect(verbTotals.read + verbTotals.write + verbTotals.unknown).toBe(609);
  });

  it('applies D3 curation: 20-tool whitelist plus generator-side boundary rules', () => {
    const manifest = buildManifest(loadCliTree(), '2026-11-07T00:00:00.000Z');
    expect(manifest.curatedWhitelist).toHaveLength(20);
    expect(manifest.curation).toMatchObject({ version: 1, decidedAt: '2026-11-07' });

    const byName = new Map(manifest.tools.map(tool => [tool.name, tool]));
    // every whitelisted tool exists
    for (const name of manifest.curatedWhitelist) {
      expect(byName.has(name)).toBe(true);
    }

    // 5.2 authType cropped at generation to the four allowed values (AD-5/AD-10)
    const watchConditionSet = byName.get('mcp_polyv_watch_condition_set') as { inputSchema: { properties: { authType: { enum: string[]; enumConfidence: string } } } };
    expect(watchConditionSet.inputSchema.properties.authType.enum).toEqual(['none', 'code', 'phone', 'info']);
    expect(watchConditionSet.inputSchema.properties.authType.enumConfidence).toBe('high');

    // 5.3 userId server-injected; channelId forced required (account-global switch guard)
    const playbackEnabledSet = byName.get('mcp_polyv_playback_enabled_set') as { inputSchema: { properties: Record<string, unknown>; required: string[] }; serverInjected: string[] };
    expect(playbackEnabledSet.inputSchema.properties.userId).toBeUndefined();
    expect(playbackEnabledSet.inputSchema.required).not.toContain('userId');
    expect(playbackEnabledSet.inputSchema.required).toContain('channelId');
    expect(playbackEnabledSet.serverInjected).toEqual(expect.arrayContaining(['source', 'userId']));

    // 5.5 reference-only note in the description (D3 decision)
    const productReference = byName.get('mcp_polyv_product_reference') as { description: string };
    expect(productReference.description).toContain('仅引用');
  });

  it('records the two runtime-shadowed local --source commands', () => {
    const manifest = buildManifest(loadCliTree(), '2026-11-07T00:00:00.000Z');
    expect(manifest.stats.sourceParamShadowed).toEqual([
      ['channel', 'viewer', 'unrelated-list'],
      ['viewer', 'list'],
    ]);
  });
});

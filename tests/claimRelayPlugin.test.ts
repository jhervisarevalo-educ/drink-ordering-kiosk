// tests/claimRelayPlugin.test.ts
import { describe, expect, it } from 'vitest';
import {
  createClaimRelayStore,
  escapeHtml,
  pickBestLanIps,
  renderClaimHtml,
} from '../vite/claimRelayPlugin.ts';

describe('claimRelayPlugin helpers', () => {
  it('claims a real 6-character serving order once and handles repeat scans idempotently', () => {
    const store = createClaimRelayStore();

    expect(store.claimCode('K48291')).toEqual({
      status: 'not_serving',
      code: 'K48291',
    });

    store.setServing({
      code: 'k48291',
      lines: [
        { quantity: 2, itemName: 'Mango' },
        { quantity: 1, itemName: 'Buko Juice' },
      ],
    });
    expect(store.getActiveOrder()?.code).toBe('K48291');

    // Non-matching or malformed codes are rejected while K48291 stays active
    expect(store.claimCode('M00123')).toEqual({
      status: 'not_serving',
      code: 'M00123',
    });
    expect(store.claimCode('../bad')).toEqual({
      status: 'not_serving',
      code: '../BAD',
    });
    expect(store.claimCode('A1')).toEqual({
      status: 'not_serving',
      code: 'A1',
    });
    expect(store.getActiveOrder()?.code).toBe('K48291');

    // First valid scan claims the order and clears active slot
    const first = store.claimCode('k48291');
    expect(first.status).toBe('claimed');
    if (first.status === 'claimed') {
      expect(first.order.code).toBe('K48291');
      expect(first.order.lines).toHaveLength(2);
    }
    expect(store.getActiveOrder()).toBeNull();

    // Repeat scan / phone page refresh returns already_claimed without re-claiming
    const repeat = store.claimCode('K48291');
    expect(repeat.status).toBe('already_claimed');
  });

  it('prefers Wi-Fi / LAN private IPv4 addresses over virtual adapters', () => {
    const sorted = pickBestLanIps([
      { name: 'vEthernet (WSL)', address: '172.24.16.1' },
      { name: 'VMware Network Adapter VMnet1', address: '192.168.56.1' },
      { name: 'Wi-Fi', address: '192.168.1.42' },
    ]);

    expect(sorted[0]).toBe('192.168.1.42');
  });

  it('escapes HTML and omits order items on the mobile confirmation page', () => {
    expect(escapeHtml('<script>"&\'</script>')).toBe(
      '&lt;script&gt;&quot;&amp;&#39;&lt;/script&gt;',
    );

    const html = renderClaimHtml({
      status: 'claimed',
      order: {
        code: 'M00123',
        lines: [{ quantity: 1, itemName: 'Mango Shake' }],
      },
    });

    expect(html).toContain('Order #M00123 Claimed!');
    expect(html).not.toContain('Mango Shake');
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import type { Product } from '../db/db';

vi.mock('y-indexeddb', () => ({
  IndexeddbPersistence: class {
    on() {}
  },
}));

import {
  applyRemoteUpdate,
  encodeFullState,
  onProductsChange,
  yProducts,
} from './crdtStore';

const product = (name: string): Product => ({
  name,
  isDeleted: false,
  createdAt: 1,
  updatedAt: 1,
});

const testKeys: string[] = [];

afterEach(() => {
  testKeys.forEach(key => yProducts.delete(key));
  testKeys.length = 0;
});

describe('crdtStore', () => {
  it('merges updates from peers and encodes the merged state', () => {
    const keyA = 'test-product-a';
    const keyB = 'test-product-b';
    testKeys.push(keyA, keyB);

    const peerA = new Y.Doc();
    const peerB = new Y.Doc();
    const syncedPeer = new Y.Doc();

    peerA.getMap<Product>('products').set(keyA, product('Product A'));
    peerB.getMap<Product>('products').set(keyB, product('Product B'));

    applyRemoteUpdate(Y.encodeStateAsUpdate(peerA));
    applyRemoteUpdate(Y.encodeStateAsUpdate(peerB));
    Y.applyUpdate(syncedPeer, encodeFullState());

    const syncedProducts = syncedPeer.getMap<Product>('products');
    expect(syncedProducts.get(keyA)).toEqual(product('Product A'));
    expect(syncedProducts.get(keyB)).toEqual(product('Product B'));

    peerA.destroy();
    peerB.destroy();
    syncedPeer.destroy();
  });

  it('notifies subscribers with product snapshots and supports cleanup', () => {
    const key = 'test-product-observer';
    testKeys.push(key);
    const onChange = vi.fn();
    const unsubscribe = onProductsChange(onChange);

    yProducts.set(key, product('Observed product'));
    expect(onChange).toHaveBeenLastCalledWith({
      [key]: product('Observed product'),
    });

    unsubscribe();
    yProducts.set(key, product('Updated product'));
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});

import {
  buildRows, isWorkerNode, nodeClusterId, parseCpu, toCsv, totals, MgmtClusterLike, MgmtNodeLike
} from '../utils/capacity';

const node = (id: string, cpu: string | undefined, roles: { worker?: boolean; controlPlane?: boolean; etcd?: boolean }): MgmtNodeLike => ({
  id,
  spec:   roles,
  status: { internalNodeStatus: { capacity: { cpu } } },
});

describe('parseCpu', () => {
  it.each([
    ['4', 4],
    ['3500m', 3.5],
    ['250m', 0.25],
    [8, 8],
    ['', 0],
    [undefined, 0],
    ['garbage', 0],
  ])('parses %p as %p', (input, expected) => {
    expect(parseCpu(input as string | number | undefined)).toBe(expected);
  });
});

describe('nodeClusterId', () => {
  it('takes the namespace part of the id', () => {
    expect(nodeClusterId({ id: 'c-m-abc123/machine-xyz' })).toBe('c-m-abc123');
  });

  it('returns an empty string for ids without a namespace', () => {
    expect(nodeClusterId({ id: 'weird' })).toBe('');
  });
});

describe('isWorkerNode', () => {
  it('counts pure workers', () => {
    expect(isWorkerNode(node('c/n', '2', { worker: true }))).toBe(true);
  });

  it('does not count control-plane/etcd-only nodes', () => {
    expect(isWorkerNode(node('c/n', '2', { controlPlane: true, etcd: true }))).toBe(false);
  });

  it('counts all-role nodes unless dedicatedOnly is set', () => {
    const allRoles = node('c/n', '2', {
      worker: true, controlPlane: true, etcd: true
    });

    expect(isWorkerNode(allRoles)).toBe(true);
    expect(isWorkerNode(allRoles, { dedicatedOnly: true })).toBe(false);
  });

  it('treats nodes with no role flags as workers', () => {
    expect(isWorkerNode(node('c/n', '2', {}))).toBe(true);
  });
});

describe('buildRows / totals', () => {
  const clusters: MgmtClusterLike[] = [
    {
      id: 'local', nameDisplay: 'local', isLocal: true
    },
    { id: 'c-m-prod', nameDisplay: 'prod' },
    { id: 'c-m-empty', nameDisplay: 'empty' },
  ];

  const nodes: MgmtNodeLike[] = [
    node('local/m1', '8', {
      worker: true, controlPlane: true, etcd: true
    }),
    node('c-m-prod/cp1', '4', { controlPlane: true, etcd: true }),
    node('c-m-prod/w1', '16', { worker: true }),
    node('c-m-prod/w2', '15500m', { worker: true }),
    node('c-m-gone/w1', '64', { worker: true }), // cluster not visible -> ignored
  ];

  it('aggregates nodes and CPUs per cluster', () => {
    const rows = buildRows(clusters, nodes);
    const prod = rows.find((r) => r.id === 'c-m-prod')!;
    const local = rows.find((r) => r.id === 'local')!;
    const empty = rows.find((r) => r.id === 'c-m-empty')!;

    expect(prod).toMatchObject({
      workerNodes: 2, workerCpus: 31.5, totalNodes: 3, totalCpus: 35.5
    });
    expect(local).toMatchObject({
      workerNodes: 1, workerCpus: 8, totalNodes: 1, totalCpus: 8
    });
    expect(empty).toMatchObject({
      workerNodes: 0, workerCpus: 0, totalNodes: 0, totalCpus: 0
    });
  });

  it('respects dedicatedOnly', () => {
    const local = buildRows(clusters, nodes, { dedicatedOnly: true }).find((r) => r.id === 'local')!;

    expect(local).toMatchObject({
      workerNodes: 0, workerCpus: 0, totalNodes: 1
    });
  });

  it('computes totals over all rows', () => {
    expect(totals(buildRows(clusters, nodes))).toStrictEqual({
      clusters: 3, workerNodes: 3, workerCpus: 39.5, totalNodes: 4, totalCpus: 43.5
    });
  });

  it('exports CSV with a total line and escapes values', () => {
    const csv = toCsv(buildRows([{ id: 'c1', nameDisplay: 'a,"b"' }], [node('c1/w', '2', { worker: true })]));

    expect(csv.split('\n')).toStrictEqual([
      'Cluster,Cluster ID,Provider,Kubernetes Version,Worker Nodes,Worker CPUs,Total Nodes,Total CPUs',
      '"a,""b""",c1,,,1,2,1,2',
      'TOTAL,,,,1,2,1,2',
      '',
    ]);
  });
});

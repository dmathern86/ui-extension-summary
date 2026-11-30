/**
 * Pure counting logic for the Cluster Capacity dashboard.
 *
 * Input: Rancher management objects from the local cluster
 *   - management.cattle.io.cluster  (one per cluster Rancher manages, incl. "local")
 *   - management.cattle.io.node     (one per node of every managed cluster; id = "<clusterId>/<nodeId>")
 *
 * Rancher sets spec.worker / spec.controlPlane / spec.etcd on each management node from the
 * node's role labels. Its CPU capacity is copied from the Kubernetes node into
 * status.internalNodeStatus.capacity.cpu.
 */

export interface MgmtNodeLike {
  id: string;
  spec?: {
    worker?: boolean;
    controlPlane?: boolean;
    etcd?: boolean;
  };
  status?: {
    internalNodeStatus?: { capacity?: { cpu?: string | number } };
    capacity?: { cpu?: string | number };
  };
}

export interface MgmtClusterLike {
  id: string;
  nameDisplay?: string;
  isLocal?: boolean;
  isReady?: boolean;
  stateDisplay?: string;
  stateBackground?: string;
  machineProviderDisplay?: string;
  provisionerDisplay?: string;
  kubernetesVersion?: string;
}

export interface CountOptions {
  /** Only count nodes that are workers and nothing else (no control plane, no etcd). */
  dedicatedOnly?: boolean;
}

export interface ClusterCapacityRow {
  id: string;
  name: string;
  isLocal: boolean;
  cluster: MgmtClusterLike;
  provider: string;
  kubernetesVersion: string;
  workerNodes: number;
  workerCpus: number;
  totalNodes: number;
  totalCpus: number;
}

export interface CapacityTotals {
  clusters: number;
  workerNodes: number;
  workerCpus: number;
  totalNodes: number;
  totalCpus: number;
}

/**
 * Kubernetes CPU quantity -> number of CPUs. "4" -> 4, "3500m" -> 3.5. Anything unparseable -> 0.
 */
export function parseCpu(value: string | number | undefined | null): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  if (!value) {
    return 0;
  }

  const str = `${ value }`.trim();
  const milli = str.endsWith('m');
  const num = parseFloat(milli ? str.slice(0, -1) : str);

  if (!Number.isFinite(num)) {
    return 0;
  }

  return milli ? num / 1000 : num;
}

export function nodeCpus(node: MgmtNodeLike): number {
  return parseCpu(node.status?.internalNodeStatus?.capacity?.cpu ?? node.status?.capacity?.cpu);
}

/** Cluster id is the namespace of the management node, i.e. the part of the id before "/". */
export function nodeClusterId(node: MgmtNodeLike): string {
  const idx = node.id?.indexOf('/') ?? -1;

  return idx > 0 ? node.id.substring(0, idx) : '';
}

export function isWorkerNode(node: MgmtNodeLike, opts: CountOptions = {}): boolean {
  const { worker = false, controlPlane = false, etcd = false } = node.spec || {};

  // A node without any role flag is treated as a worker, the same way Rancher does.
  const effectiveWorker = worker || (!controlPlane && !etcd);

  if (!effectiveWorker) {
    return false;
  }

  return opts.dedicatedOnly ? !controlPlane && !etcd : true;
}

function round(n: number): number {
  return Math.round(n * 1000) / 1000;
}

export function buildRows(
  clusters: MgmtClusterLike[],
  nodes: MgmtNodeLike[],
  opts: CountOptions = {}
): ClusterCapacityRow[] {
  const rows = new Map<string, ClusterCapacityRow>();

  for (const c of clusters) {
    rows.set(c.id, {
      id:                c.id,
      name:              c.nameDisplay || c.id,
      isLocal:           !!c.isLocal,
      cluster:           c,
      provider:          c.provisionerDisplay || c.machineProviderDisplay || '',
      kubernetesVersion: c.kubernetesVersion || '',
      workerNodes:       0,
      workerCpus:        0,
      totalNodes:        0,
      totalCpus:         0,
    });
  }

  for (const n of nodes) {
    const row = rows.get(nodeClusterId(n));

    if (!row) {
      continue; // node of a cluster we cannot see (or that is being deleted)
    }

    const cpus = nodeCpus(n);

    row.totalNodes += 1;
    row.totalCpus += cpus;

    if (isWorkerNode(n, opts)) {
      row.workerNodes += 1;
      row.workerCpus += cpus;
    }
  }

  return [...rows.values()].map((r) => ({
    ...r,
    workerCpus: round(r.workerCpus),
    totalCpus:  round(r.totalCpus),
  }));
}

export function totals(rows: ClusterCapacityRow[]): CapacityTotals {
  return rows.reduce<CapacityTotals>((acc, r) => {
    acc.clusters += 1;
    acc.workerNodes += r.workerNodes;
    acc.workerCpus = round(acc.workerCpus + r.workerCpus);
    acc.totalNodes += r.totalNodes;
    acc.totalCpus = round(acc.totalCpus + r.totalCpus);

    return acc;
  }, {
    clusters: 0, workerNodes: 0, workerCpus: 0, totalNodes: 0, totalCpus: 0
  });
}

function csvCell(v: string | number): string {
  const s = `${ v }`;

  return /[",\n]/.test(s) ? `"${ s.replace(/"/g, '""') }"` : s;
}

export function toCsv(rows: ClusterCapacityRow[]): string {
  const header = ['Cluster', 'Cluster ID', 'Provider', 'Kubernetes Version', 'Worker Nodes', 'Worker CPUs', 'Total Nodes', 'Total CPUs'];
  const lines = rows.map((r) => [r.name, r.id, r.provider, r.kubernetesVersion, r.workerNodes, r.workerCpus, r.totalNodes, r.totalCpus]);
  const t = totals(rows);

  lines.push(['TOTAL', '', '', '', t.workerNodes, t.workerCpus, t.totalNodes, t.totalCpus]);

  return `${ [header, ...lines].map((l) => l.map(csvCell).join(',')).join('\n') }\n`;
}

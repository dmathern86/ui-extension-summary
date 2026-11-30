# Cluster Capacity — Rancher UI Extension

Adds a **Cluster Capacity** page to the Rancher side menu that shows, for every cluster managed by Rancher:

- number of worker nodes and their total CPUs
- number of all nodes and their total CPUs
- totals across all clusters, plus a CSV export

Data comes from Rancher's `management.cattle.io.node` objects (role flags and `status.internalNodeStatus.capacity.cpu`), so one API call covers all clusters and the page updates live.

Options on the page:

- **Count only dedicated worker nodes**: ignore nodes that also run the control plane or etcd.
- **Include the local (Rancher) cluster**

Requires Rancher 2.10 or later.

## Install in Rancher

1. **Extensions → ⋮ → Manage Repositories → Create**
   - Target: *Git repository containing Helm chart or cluster template definitions*
   - Git Repo URL: this repository
   - Git Branch: `gh-pages`
   - Authentication: needed because the repository is private (SSH key or HTTP token with read access)
2. **Extensions → Available → Cluster Capacity → Install**

## Release a new version

1. Bump `version` in `pkg/cluster-capacity/package.json` (e.g. `0.2.0`) and push to `main`.
2. Create a GitHub release with the tag `cluster-capacity-<version>` (e.g. `cluster-capacity-0.2.0`).
3. The *Build and Release Extension Charts* workflow builds the Helm chart and commits it to `gh-pages`.
4. In Rancher, refresh the repository and upgrade the extension.

## Develop

Requires Node.js 24+ and Yarn 1.

```bash
yarn install
yarn test                         # unit tests
yarn lint
yarn build-pkg cluster-capacity   # build into dist-pkg/
yarn serve-pkgs                   # serve dist-pkg/ on :4500 for Extensions → Developer Load
```

Code:

- `pkg/cluster-capacity/pages/Dashboard.vue`: the page
- `pkg/cluster-capacity/utils/capacity.ts`: counting logic (unit tested)
- `pkg/cluster-capacity/product.ts`, `routing/index.ts`: side-menu entry and route

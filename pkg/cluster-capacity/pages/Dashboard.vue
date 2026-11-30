<script>
import { MANAGEMENT } from '@shell/config/types';
import Loading from '@shell/components/Loading';
import SortableTable from '@shell/components/SortableTable';
import { Banner } from '@components/Banner';
import { BadgeState } from '@components/BadgeState';
import { Checkbox } from '@components/Form/Checkbox';
import { downloadFile } from '@shell/utils/download';
import { buildRows, totals, toCsv } from '../utils/capacity';

export default {
  name: 'ClusterCapacityDashboard',

  components: {
    Loading, SortableTable, Banner, BadgeState, Checkbox
  },

  async fetch() {
    if (!this.canListClusters || !this.canListNodes) {
      return;
    }

    // findAll also opens a watch, so the numbers stay live while the page is open
    await Promise.all([
      this.$store.dispatch('management/findAll', { type: MANAGEMENT.CLUSTER }),
      this.$store.dispatch('management/findAll', { type: MANAGEMENT.NODE }),
    ]);

    this.loadedAt = new Date();
  },

  data() {
    return {
      dedicatedOnly: false,
      includeLocal:  true,
      loadedAt:      null,
    };
  },

  computed: {
    canListClusters() {
      return !!this.$store.getters['management/schemaFor'](MANAGEMENT.CLUSTER);
    },

    canListNodes() {
      return !!this.$store.getters['management/schemaFor'](MANAGEMENT.NODE);
    },

    clusters() {
      const all = this.$store.getters['management/all'](MANAGEMENT.CLUSTER) || [];

      return this.includeLocal ? all : all.filter((c) => !c.isLocal);
    },

    nodes() {
      return this.$store.getters['management/all'](MANAGEMENT.NODE) || [];
    },

    rows() {
      return buildRows(this.clusters, this.nodes, { dedicatedOnly: this.dedicatedOnly });
    },

    summary() {
      return totals(this.rows);
    },

    asOf() {
      return this.loadedAt ? this.loadedAt.toLocaleString() : '';
    },

    headers() {
      return [
        {
          name:     'state',
          labelKey: 'tableHeaders.state',
          value:    'cluster.stateDisplay',
          sort:     ['cluster.stateSort', 'name'],
          width:    100,
        },
        {
          name:     'name',
          labelKey: 'tableHeaders.name',
          value:    'name',
          sort:     ['name'],
        },
        {
          name:     'provider',
          labelKey: 'tableHeaders.provider',
          value:    'provider',
          sort:     ['provider', 'name'],
        },
        {
          name:     'version',
          labelKey: 'tableHeaders.version',
          value:    'kubernetesVersion',
          sort:     ['kubernetesVersion', 'name'],
        },
        {
          name:     'workerNodes',
          labelKey: 'clusterCapacity.table.workerNodes',
          value:    'workerNodes',
          sort:     ['workerNodes:desc', 'name'],
          align:    'right',
          width:    130,
        },
        {
          name:     'workerCpus',
          labelKey: 'clusterCapacity.table.workerCpus',
          value:    'workerCpus',
          sort:     ['workerCpus:desc', 'name'],
          align:    'right',
          width:    130,
        },
        {
          name:     'totalNodes',
          labelKey: 'clusterCapacity.table.totalNodes',
          value:    'totalNodes',
          sort:     ['totalNodes:desc', 'name'],
          align:    'right',
          width:    110,
        },
        {
          name:     'totalCpus',
          labelKey: 'clusterCapacity.table.totalCpus',
          value:    'totalCpus',
          sort:     ['totalCpus:desc', 'name'],
          align:    'right',
          width:    110,
        },
      ];
    },
  },

  methods: {
    clusterLink(row) {
      return { name: 'c-cluster-explorer', params: { cluster: row.id } };
    },

    exportCsv() {
      const stamp = new Date().toISOString().slice(0, 10);

      downloadFile(`cluster-capacity-${ stamp }.csv`, toCsv(this.rows), 'text/csv;charset=utf-8');
    },
  },
};
</script>

<template>
  <Loading v-if="$fetchState.pending" />

  <div
    v-else
    class="cluster-capacity"
  >
    <header class="cc-header">
      <div>
        <h1>{{ t('clusterCapacity.title') }}</h1>
        <span
          v-if="asOf"
          class="text-muted"
        >{{ t('clusterCapacity.asOf', { date: asOf }) }}</span>
      </div>
      <button
        type="button"
        class="btn role-secondary"
        :disabled="!rows.length"
        data-testid="cluster-capacity-export"
        @click="exportCsv"
      >
        <i class="icon icon-download mr-5" />
        {{ t('clusterCapacity.exportCsv') }}
      </button>
    </header>

    <Banner
      v-if="!canListClusters || !canListNodes"
      color="error"
      :label="t('clusterCapacity.noPermission')"
    />

    <template v-else>
      <div class="cc-options">
        <Checkbox
          v-model:value="dedicatedOnly"
          :label="t('clusterCapacity.options.dedicatedOnly')"
          :tooltip="t('clusterCapacity.options.dedicatedOnlyTooltip')"
        />
        <Checkbox
          v-model:value="includeLocal"
          :label="t('clusterCapacity.options.includeLocal')"
        />
      </div>

      <div class="summary-section">
        <section class="summary-block">
          <h3 class="summary-title">
            {{ t('clusterCapacity.summary.workers') }}
          </h3>
          <div class="stats">
            <div class="stat">
              <div
                class="stat-value"
                data-testid="cluster-capacity-total-worker-nodes"
              >
                {{ summary.workerNodes }}
              </div>
              <div class="stat-label">
                {{ t('clusterCapacity.summary.workerNodes') }}
              </div>
            </div>
            <div class="stat">
              <div
                class="stat-value"
                data-testid="cluster-capacity-total-worker-cpus"
              >
                {{ summary.workerCpus }}
              </div>
              <div class="stat-label">
                {{ t('clusterCapacity.summary.workerCpus') }}
              </div>
            </div>
          </div>
        </section>
        <section class="summary-block">
          <h3 class="summary-title">
            {{ t('clusterCapacity.summary.all') }}
          </h3>
          <div class="stats">
            <div class="stat">
              <div class="stat-value">
                {{ summary.clusters }}
              </div>
              <div class="stat-label">
                {{ t('clusterCapacity.summary.clusters') }}
              </div>
            </div>
            <div class="stat">
              <div class="stat-value">
                {{ summary.totalNodes }}
              </div>
              <div class="stat-label">
                {{ t('clusterCapacity.summary.totalNodes') }}
              </div>
            </div>
            <div class="stat">
              <div class="stat-value">
                {{ summary.totalCpus }}
              </div>
              <div class="stat-label">
                {{ t('clusterCapacity.summary.totalCpus') }}
              </div>
            </div>
          </div>
        </section>
      </div>

      <SortableTable
        :rows="rows"
        :headers="headers"
        key-field="id"
        :table-actions="false"
        :row-actions="false"
        :paging="true"
        :rows-per-page="50"
        default-sort-by="name"
        :no-rows-key="'clusterCapacity.table.noRows'"
      >
        <template #cell:state="{ row }">
          <BadgeState :value="row.cluster" />
        </template>
        <template #cell:name="{ row }">
          <router-link
            v-if="row.cluster.isReady"
            :to="clusterLink(row)"
          >
            {{ row.name }}
          </router-link>
          <span v-else>{{ row.name }}</span>
          <span
            v-if="row.isLocal"
            class="text-muted ml-5"
          >({{ t('clusterCapacity.table.local') }})</span>
        </template>
      </SortableTable>
    </template>
  </div>
</template>

<style lang="scss" scoped>
.cc-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;

  h1 { font-size: 24px; margin: 0; }
}

.cc-options {
  display: flex;
  gap: 24px;
  margin-bottom: 16px;
}

.summary-section {
  display: flex;
  align-items: stretch;
  border: var(--border-width) solid var(--input-border);
  border-radius: 6px;
  margin-bottom: 24px;
}

.summary-block {
  flex: 1 1 0;
  min-width: 0;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;

  & + & { border-left: var(--border-width) solid var(--input-border); }
}

.summary-title {
  margin: 0;
  font-size: 18px;
  font-weight: 400;
  line-height: 21px;
}

.stats {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 32px;
  padding: 16px 0;
}

.stat {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
  text-align: center;
}

.stat-value { font-size: 28px; font-weight: 700; line-height: 36px; }
.stat-label { font-size: 14px; line-height: 20px; color: var(--disabled-text); }

@media (max-width: 1200px) {
  .summary-section { flex-direction: column; }
  .summary-block + .summary-block { border-left: 0; border-top: var(--border-width) solid var(--input-border); }
}
</style>

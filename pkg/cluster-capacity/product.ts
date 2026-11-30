import { IPlugin } from '@shell/core/types';
import { BLANK_CLUSTER, DASHBOARD_ROUTE_NAME, DASHBOARD_VIRTUAL_TYPE, PRODUCT_NAME } from './config/constants';

// Registers "Cluster Capacity" as a top-level product in the Rancher side menu.
// Uses the classic DSL so the extension works on every Rancher version from 2.10 onwards.
export function init($plugin: IPlugin, store: any) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const { product, virtualType, basicType } = $plugin.DSL(store, PRODUCT_NAME);

  product({
    icon:                'dashboard',
    inStore:             'management',
    weight:              100,
    showClusterSwitcher: false,
    to:                  {
      name:   DASHBOARD_ROUTE_NAME,
      params: { product: PRODUCT_NAME, cluster: BLANK_CLUSTER }
    }
  });

  virtualType({
    labelKey: 'clusterCapacity.nav.dashboard',
    name:     DASHBOARD_VIRTUAL_TYPE,
    route:    {
      name:   DASHBOARD_ROUTE_NAME,
      params: { product: PRODUCT_NAME, cluster: BLANK_CLUSTER }
    }
  });

  basicType([DASHBOARD_VIRTUAL_TYPE]);
}

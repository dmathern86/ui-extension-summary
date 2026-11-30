import Dashboard from '../pages/Dashboard.vue';
import { BLANK_CLUSTER, DASHBOARD_ROUTE_NAME, PRODUCT_NAME } from '../config/constants';

const routes = [
  {
    name:      DASHBOARD_ROUTE_NAME,
    path:      `/${ PRODUCT_NAME }/c/:cluster/dashboard`,
    component: Dashboard,
    meta:      {
      product: PRODUCT_NAME,
      cluster: BLANK_CLUSTER,
      pkg:     PRODUCT_NAME
    }
  }
];

export default routes;

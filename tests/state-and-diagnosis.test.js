'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');

describe('Modular ES6 Client State, Derived Selectors & M2 Defect Regression Suite', () => {
  it('M2.1 enforces unidirectional state updates and notifies subscribers', async () => {
    const stateModUrl = pathToFileURL(path.resolve(__dirname, '../public/js/state.js')).href;
    const { createStore, createInitialState } = await import(stateModUrl);

    const store = createStore(createInitialState());
    let observedCount = 0;
    const unsubscribe = store.subscribe(() => {
      observedCount += 1;
    });

    store.setState({ activeTab: 'request' });
    assert.equal(store.getState().activeTab, 'request');
    assert.equal(observedCount, 1);

    unsubscribe();
    store.setState({ activeTab: 'staff' });
    assert.equal(observedCount, 1);
  });

  it('M2.2 Regression Check: filtering J1 catalog results preserves global KPIs and J2 borrowable equipment list', async () => {
    const stateModUrl = pathToFileURL(path.resolve(__dirname, '../public/js/state.js')).href;
    const {
      createStore,
      createInitialState,
      selectKpiMetrics,
      selectBorrowableEquipment,
      selectCatalogResults
    } = await import(stateModUrl);

    const fullCatalog = [
      { id: 1, code: 'EMB-001', name: 'ESP32-S3 DevKitC', category: 'Embedded Systems', total_stock: 10, available_stock: 8 },
      { id: 2, code: 'ELC-001', name: 'Rigol DS1054Z Oscilloscope', category: 'Electronics', total_stock: 6, available_stock: 6 },
      { id: 3, code: 'ROB-002', name: 'Jetson Orin Nano', category: 'Robotics', total_stock: 2, available_stock: 0 }
    ];

    const filteredEsp32Only = [fullCatalog[0]];

    const store = createStore(createInitialState());
    store.setState({
      allEquipment: fullCatalog,
      equipment: filteredEsp32Only,
      filters: { q: 'ESP32', category: 'Embedded Systems', inStock: true },
      loans: [
        { id: 101, status: 'Pending' },
        { id: 102, status: 'Checked Out' }
      ]
    });

    const state = store.getState();

    // J1 filtered catalog view shows only the 1 matched item
    assert.equal(selectCatalogResults(state).length, 1);
    assert.equal(selectCatalogResults(state)[0].code, 'EMB-001');

    // Global KPI strip MUST still reflect all 3 catalog items (18 total units, 14 available units)
    const kpi = selectKpiMetrics(state);
    assert.equal(kpi.totalItems, 3);
    assert.equal(kpi.totalUnits, 18);
    assert.equal(kpi.availableUnits, 14);
    assert.equal(kpi.pendingLoans, 1);
    assert.equal(kpi.checkedOutLoans, 1);

    // J2 Request Loan dropdown MUST still include all 3 items across all categories
    const borrowable = selectBorrowableEquipment(state);
    assert.equal(borrowable.length, 3);
  });

  it('M2.3 builds accurate query URLs and escapes untrusted HTML characters safely', async () => {
    const apiModUrl = pathToFileURL(path.resolve(__dirname, '../public/js/api.js')).href;
    const renderModUrl = pathToFileURL(path.resolve(__dirname, '../public/js/render.js')).href;

    const { buildEquipmentQueryPath, buildLoansQueryPath } = await import(apiModUrl);
    const { escapeHtml } = await import(renderModUrl);

    assert.equal(
      buildEquipmentQueryPath({ category: 'Embedded', inStock: true, q: 'ESP32' }),
      '/api/equipment?category=Embedded&inStock=true&q=ESP32'
    );
    assert.equal(
      buildLoansQueryPath({ status: 'Pending' }),
      '/api/loans?status=Pending'
    );

    const escaped = escapeHtml('<img src=x onerror="alert(1)"> & \'quote\'');
    assert.equal(escaped, '&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; &#39;quote&#39;');
  });
});

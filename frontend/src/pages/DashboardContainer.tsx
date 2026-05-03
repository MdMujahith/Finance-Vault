import { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { fetchAssets, fetchLiabilities, fetchHistory, fetchInvestments, deleteAsset, deleteLiability, addAsset, addLiability } from '../lib/api';
import type { FinanceItem, ModalType, HistorySnapshot, Page } from '../types';

import MetricCard from '../components/ui/MetricCard';
import AssetList from '../components/ui/AssetList';
import LiabilityList from '../components/ui/LiabilityList';
import AddModal from '../components/ui/AddModal';
import { SectionErrorBoundary, PageErrorBoundary } from '../components/ui/Errorboundary';

import AreaChartPanel from '../components/charts/AreaChartPanel';
import DonutChart from '../components/charts/DonutChart';

const AssetsPage      = lazy(() => import('./AssetsPage'));
const LiabilitiesPage = lazy(() => import('./LiabilitiesPage'));

interface InvestmentItem {
  id:             number;
  name:           string;
  asset_type:     string;
  current_value:  number;
  current_price:  number;
  quantity:       number;
  buy_price:      number;
  gain_loss:      number;
  gain_loss_pct:  number;
  is_profit:      boolean;
}

interface Props {
  page: Page;
  setPage: (p: Page) => void;
  formatAmount: (n: number) => string;
  onDataChange: () => void;
}

export default function DashboardContainer({ page, setPage, formatAmount, onDataChange }: Props) {
  const [assets,       setAssets]       = useState<FinanceItem[]>([]);
  const [liabilities,  setLiabilities]  = useState<FinanceItem[]>([]);
  const [history,      setHistory]      = useState<HistorySnapshot[]>([]);
  const [investments,  setInvestments]  = useState<InvestmentItem[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [modal,        setModal]        = useState<ModalType | null>(null);
  const [editItem,     setEditItem]     = useState<FinanceItem | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [a, l, h, inv] = await Promise.all([
        fetchAssets(), fetchLiabilities(), fetchHistory(), fetchInvestments(),
      ]);
      setAssets(a); setLiabilities(l); setHistory(h); setInvestments(inv);
      onDataChange(); // Sync initial totals with the Sidebar
    } catch (err: unknown) {
      if (import.meta.env.DEV) console.error('API Error:', err);
    } finally {
      setLoading(false);
    }
  }, [onDataChange]);

  useEffect(() => { loadData(); }, [loadData]);

  useEffect(() => {
    if (page === 'dashboard') {
      fetchInvestments().then(setInvestments).catch(() => {});
    }
  }, [page]);

  const investmentsTotal = investments.reduce((s, i) => s + (i.current_value ?? 0), 0);
  const totalAssets      = assets.reduce((s, a) => s + (a.current_value ?? 0), 0) + investmentsTotal;
  const totalLiabilities = liabilities.reduce((s, l) => s + (l.value ?? 0), 0);
  const netWorth         = totalAssets - totalLiabilities;

  const openEdit = (item: FinanceItem, type: 'assets' | 'liabilities') => {
    setEditItem(item); setModal(type);
  };
  const closeModal = () => { setModal(null); setEditItem(null); };

  const handleDelete = async (id: number, type: 'assets' | 'liabilities') => {
    if (type === 'assets') { await deleteAsset(id); setAssets(p => p.filter(a => a.id !== id)); }
    else { await deleteLiability(id); setLiabilities(p => p.filter(l => l.id !== id)); }
    onDataChange();
  };

  const handleAdd = async (data: {
    name: string; category: string; value: number;
    purchase_value?: number; type: 'assets' | 'liabilities';
  }) => {
    if (editItem) {
      if (data.type === 'assets') setAssets(await fetchAssets());
      else setLiabilities(await fetchLiabilities());
    } else {
      if (data.type === 'assets') {
        const cur = Number(data.value), pur = Number(data.purchase_value);
        const newItem = await addAsset({
          name: data.name, category: data.category,
          purchase_value: isNaN(pur) || pur <= 0 ? cur : pur,
          current_value: cur,
        });
        setAssets(p => [...p, newItem]);
      } else {
        const newItem = await addLiability({
          name: data.name, category: data.category, value: Number(data.value),
        });
        setLiabilities(p => [...p, newItem]);
      }
    }
    onDataChange();
    closeModal();
  };

  return (
    <>
      {page === 'dashboard' && (
        <>
          <div className="page-header">
            <div>
              <h1 style={{
                fontSize: 24, fontWeight: 500, color: 'var(--text-1)',
                fontFamily: "'Google Sans', sans-serif", margin: 0,
              }}>
                Portfolio Overview
              </h1>
              <p style={{ fontSize: 12, color: 'var(--text-2)', marginTop: 3 }}>
                {new Date().toLocaleString('en-IN', {
                  weekday: 'short', day: '2-digit', month: 'short',
                  hour: '2-digit', minute: '2-digit',
                })}
              </p>
            </div>
          </div>

          {loading && assets.length === 0 && liabilities.length === 0 ? (
            <>
              <div className="metric-grid">
                {[1,2,3].map(i => (
                  <div key={i} className="card skeleton" style={{ height: 90 }} />
                ))}
              </div>
              <div className="chart-row" style={{ marginBottom: 12 }}>
                <div className="card skeleton" style={{ height: 240 }} />
                <div className="card skeleton" style={{ height: 240 }} />
              </div>
              <div className="lists-row">
                <div className="card skeleton" style={{ height: 200 }} />
                <div className="card skeleton" style={{ height: 200 }} />
              </div>
            </>
          ) : (
            <>
              <div className="metric-grid">
                <SectionErrorBoundary label="Net Worth card">
                  <MetricCard label="Net Worth" value={netWorth}
                    sentiment={netWorth >= 0 ? 'pos' : 'neg'}
                    loading={loading} formatAmount={formatAmount} />
                </SectionErrorBoundary>
                <SectionErrorBoundary label="Assets card">
                  <MetricCard label="Total Assets" value={totalAssets}
                    sentiment="pos" loading={loading} formatAmount={formatAmount} />
                </SectionErrorBoundary>
                <SectionErrorBoundary label="Liabilities card">
                  <MetricCard label="Total Liabilities" value={totalLiabilities}
                    sentiment="neg" loading={loading} formatAmount={formatAmount} />
                </SectionErrorBoundary>
              </div>

              <SectionErrorBoundary label="Charts">
                <div className="chart-row">
                  <AreaChartPanel assets={assets} liabilities={liabilities}
                    history={history} investments={investments} formatAmount={formatAmount} />
                  <DonutChart assets={assets} investments={investments}
                    formatAmount={formatAmount} />
                </div>
              </SectionErrorBoundary>

              <div className="lists-row">
                <SectionErrorBoundary label="Asset list">
                  <AssetList assets={assets} loading={loading}
                    onDelete={id  => handleDelete(id, 'assets')}
                    onAdd={() => { setEditItem(null); setModal('assets'); }}
                    onEdit={item => openEdit(item, 'assets')}
                    onViewAll={() => setPage('assets')}
                    formatAmount={formatAmount} />
                </SectionErrorBoundary>
                <SectionErrorBoundary label="Liability list">
                  <LiabilityList liabilities={liabilities} loading={loading}
                    onDelete={id  => handleDelete(id, 'liabilities')}
                    onAdd={() => { setEditItem(null); setModal('liabilities'); }}
                    onEdit={item => openEdit(item, 'liabilities')}
                    onViewAll={() => setPage('liabilities')}
                    formatAmount={formatAmount} />
                </SectionErrorBoundary>
              </div>
            </>
          )}
        </>
      )}

      {page === 'assets' && (
        <PageErrorBoundary>
          <Suspense fallback={<div className="card skeleton" style={{ height: 300, margin: 24 }} />}>
            <AssetsPage
              assets={assets}
              loading={loading}
              onDelete={id   => handleDelete(id, 'assets')}
              onAdd={() => { setEditItem(null); setModal('assets'); }}
              onEdit={item  => openEdit(item, 'assets')}
              onBack={() => setPage('dashboard')}
              formatAmount={formatAmount}
            />
          </Suspense>
        </PageErrorBoundary>
      )}

      {page === 'liabilities' && (
        <PageErrorBoundary>
          <Suspense fallback={<div className="card skeleton" style={{ height: 300, margin: 24 }} />}>
            <LiabilitiesPage
              liabilities={liabilities}
              totalAssets={totalAssets}
              loading={loading}
              onDelete={id   => handleDelete(id, 'liabilities')}
              onAdd={() => { setEditItem(null); setModal('liabilities'); }}
              onEdit={item  => openEdit(item, 'liabilities')}
              onBack={() => setPage('dashboard')}
              formatAmount={formatAmount}
            />
          </Suspense>
        </PageErrorBoundary>
      )}

      {modal && (
        <AddModal
          type={modal}
          initial={editItem}
          onClose={closeModal}
          onSave={handleAdd}
        />
      )}
    </>
  );
}

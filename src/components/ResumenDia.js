import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { getLocationFilter } from '../utils/sessionUtils';

const money = (v) => `$${(parseFloat(v) || 0).toFixed(2)}`;

function Kpi({ label, value, hint, tone }) {
    const claseValor = tone === 'danger' ? 'is-negative' : tone === 'success' ? 'is-positive' : '';
    const claseCaja = tone === 'accent' ? 'is-accent' : tone === 'success' ? 'is-success' : tone === 'danger' ? 'is-danger' : '';
    return (
        <div className={`ui-kpi ${claseCaja}`}>
            <span className="ui-kpi-label">{label}</span>
            <span className={`ui-kpi-value ${claseValor}`}>{value}</span>
            {hint && <span className="ui-kpi-hint">{hint}</span>}
        </div>
    );
}

function ResumenDia({ refreshKey = 0 }) {
    const [data, setData] = useState(null);
    const [error, setError] = useState('');

    useEffect(() => {
        let activo = true;

        const cargar = async () => {
            try {
                const params = {};
                const filtro = getLocationFilter();
                if (filtro) params.ubicacion_id = parseInt(filtro, 10);
                const r = await api.getResumenDia(params);
                if (activo) { setData(r.data); setError(''); }
            } catch (e) {
                if (activo) setError(e.response?.data?.detail || 'No se pudo cargar el resumen del día.');
            }
        };

        cargar();
        return () => { activo = false; };
    }, [refreshKey]);

    if (error) {
        return (
            <section className="ui-section">
                <div className="ui-section-body tight">
                    <p className="ui-msg is-error">{error}</p>
                </div>
            </section>
        );
    }

    if (!data) {
        return (
            <section className="ui-section">
                <div className="ui-section-body tight">
                    <p className="ui-msg">Cargando resumen del día...</p>
                </div>
            </section>
        );
    }

    const gastos = data.gastos || {};
    const metodos = data.por_metodo || [];
    const neta = data.ganancia_neta;

    return (
        <section className="ui-section">
            <div className="ui-section-head">
                <div>
                    <h2>Resumen de hoy</h2>
                    <p>
                        {data.fecha}
                        {data.todas_las_sedes ? ' · todas las sedes' : ''}
                    </p>
                </div>
                <span className="ui-badge">{data.ventas.pedidos} pedidos</span>
            </div>

            <div className="ui-section-body">
                <div className="ui-grid ui-grid-kpi">
                    <Kpi
                        label="Ventas"
                        value={money(data.ventas.total)}
                        hint={`ticket ${money(data.ventas.ticket_promedio)}`}
                        tone="accent"
                    />
                    <Kpi label="Costo de productos" value={money(data.costo_productos)} />
                    <Kpi label="Ganancia bruta" value={money(data.ganancia_bruta)} />
                    <Kpi label="Gastos del negocio" value={money(gastos.negocio)} />
                    <Kpi label="Compras" value={money(data.compras)} />
                    <Kpi
                        label="Ganancia neta"
                        value={money(neta)}
                        tone={neta < 0 ? 'danger' : 'success'}
                    />
                    <Kpi label="Caja del día" value={money(data.caja_del_dia)} />
                    <Kpi label="Por cobrar" value={money(data.por_cobrar_plataformas)} />
                    <Kpi label="Retiros personales" value={money(gastos.personal)} />
                </div>

                {metodos.length > 0 && (
                    <>
                        <hr className="ui-divider" />
                        <div className="ui-row" style={{ justifyContent: 'space-between' }}>
                            <strong style={{ fontSize: '0.9rem' }}>Cobros por método</strong>
                            <div className="ui-row">
                                {metodos.map(m => (
                                    <span key={m.tipo} className={`ui-badge ${m.es_caja ? 'is-success' : 'is-warning'}`}>
                                        {m.tipo}: {money(m.monto)}
                                    </span>
                                ))}
                            </div>
                        </div>
                    </>
                )}
            </div>
        </section>
    );
}

export default ResumenDia;
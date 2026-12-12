import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { getLocationFilter } from '../utils/sessionUtils';
import './ResumenDia.css';

const money = (v) => `$${(parseFloat(v) || 0).toFixed(2)}`;

function Card({ titulo, valor, detalle, destacado }) {
    return (
        <div className={`resumen-card ${destacado ? 'destacado' : ''}`}>
            <span className="titulo">{titulo}</span>
            <span className="valor">{valor}</span>
            {detalle && <span className="detalle">{detalle}</span>}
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
                if (activo) setData(r.data);
            } catch (e) {
                if (activo) setError(e.response?.data?.detail || 'No se pudo cargar el resumen del día.');
            }
        };

        cargar();
        return () => { activo = false; };
    }, [refreshKey]);

    if (error) return <div className="resumen-dia"><p>{error}</p></div>;
    if (!data) return <div className="resumen-dia"><p>Cargando resumen...</p></div>;

    const gastos = data.gastos || {};
    const metodos = data.por_metodo || [];

    return (
        <div className="resumen-dia">
            <h2>
                Resumen de hoy — {data.fecha}
                {data.todas_las_sedes ? ' (todas las sedes)' : ''}
            </h2>

            <div className="resumen-grid">
                <Card
                    titulo="Ventas"
                    valor={money(data.ventas.total)}
                    detalle={`${data.ventas.pedidos} pedidos · ticket ${money(data.ventas.ticket_promedio)}`}
                />
                <Card titulo="Costo de productos" valor={money(data.costo_productos)} />
                <Card titulo="Ganancia bruta" valor={money(data.ganancia_bruta)} destacado />
                <Card titulo="Gastos del negocio" valor={money(gastos.negocio)} />
                <Card titulo="Compras" valor={money(data.compras)} />
                <Card titulo="Ganancia neta" valor={money(data.ganancia_neta)} destacado />
                <Card titulo="Caja del día" valor={money(data.caja_del_dia)} />
                <Card titulo="Por cobrar (plataformas)" valor={money(data.por_cobrar_plataformas)} />
                <Card titulo="Retiros personales" valor={money(gastos.personal)} />
            </div>

            {metodos.length > 0 && (
                <div className="resumen-metodos">
                    <h3>Cobros por método</h3>
                    {metodos.map(m => (
                        <div key={m.tipo} className="metodo-row">
                            <span>{m.tipo}{m.es_caja ? '' : ' (por cobrar)'}</span>
                            <strong>{money(m.monto)}</strong>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

export default ResumenDia;
import React, { useEffect, useState, useCallback } from 'react';
import api from '../services/api';

const money = (v) => `$${(parseFloat(v) || 0).toFixed(2)}`;

const isoDia = (d) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dia = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${dia}`;
};

const restarDias = (n) => {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return d;
};

const esDeHoy = (fechaIso) => fechaIso.slice(0, 10) === isoDia(new Date());

function FacturacionPage() {
    const [filtro, setFiltro] = useState('hoy');
    const [pendientes, setPendientes] = useState([]);
    const [seleccion, setSeleccion] = useState([]);
    const [emitidas, setEmitidas] = useState([]);
    const [config, setConfig] = useState(null);
    const [mensaje, setMensaje] = useState('');
    const [esError, setEsError] = useState(false);
    const [cargando, setCargando] = useState(false);
    const [modal, setModal] = useState(null);
    const [form, setForm] = useState({ tipo: 'cedula', identificacion: '', nombre: '', email: '' });

    const cargar = useCallback(async () => {
        setCargando(true);
        setMensaje('');
        try {
            const params = {};
            if (filtro === 'semana') params.desde = isoDia(restarDias(6));
            if (filtro === 'todas') params.todas = true;

            const [pend, fact, cfg] = await Promise.all([
                api.getFacturasPendientes(params),
                api.getFacturas({}),
                api.getConfigFacturacion().catch(() => ({ data: null })),
            ]);

            setPendientes(pend.data);
            setEmitidas(fact.data);
            setConfig(cfg.data);
            setSeleccion([]);
        } catch (e) {
            setMensaje(e.response?.data?.detail || 'No se pudieron cargar los datos.');
            setEsError(true);
        } finally {
            setCargando(false);
        }
    }, [filtro]);

    useEffect(() => { cargar(); }, [cargar]);

    const alternar = (pedidoId) => {
        setSeleccion(prev => prev.includes(pedidoId)
            ? prev.filter(id => id !== pedidoId)
            : [...prev, pedidoId]);
    };

    const alternarTodos = () => {
        setSeleccion(prev => prev.length === pendientes.length
            ? []
            : pendientes.map(p => p.pedido_id));
    };

    const facturarSeleccion = async () => {
        if (seleccion.length === 0) return;
        const ok = window.confirm(
            `¿Facturar ${seleccion.length} pedido(s) como CONSUMIDOR FINAL?\n\n` +
            `La fecha de la factura será la de hoy (${isoDia(new Date())}).`
        );
        if (!ok) return;

        setCargando(true);
        try {
            const r = await api.facturarLote({ pedido_ids: seleccion });
            setMensaje(r.data.mensaje || 'Facturas emitidas.');
            setEsError(false);
            await cargar();
        } catch (e) {
            setMensaje(e.response?.data?.detail || 'Error al facturar el lote.');
            setEsError(true);
        } finally {
            setCargando(false);
        }
    };

    const abrirModal = (pedido) => {
        setModal(pedido);
        setForm({ tipo: 'cedula', identificacion: '', nombre: '', email: '' });
        setMensaje('');
    };

    const emitirConDatos = async (e) => {
        e.preventDefault();
        if (!form.identificacion.trim() || !form.nombre.trim()) {
            setMensaje('Necesitas identificación y nombre para facturar con datos.');
            setEsError(true);
            return;
        }
        setCargando(true);
        try {
            const r = await api.emitirFactura(modal.pedido_id, {
                tipo_identificacion: form.tipo,
                identificacion: form.identificacion,
                nombre_factura: form.nombre,
                email: form.email,
            });
            setMensaje(`Factura ${r.data.numero} — ${r.data.estado_sri}`);
            setEsError(false);
            setModal(null);
            await cargar();
        } catch (err) {
            setMensaje(err.response?.data?.detail || 'Error al emitir la factura.');
            setEsError(true);
        } finally {
            setCargando(false);
        }
    };

    const ambientePruebas = config && config.ambiente === '1';

    return (
        <div className="ui-page">
            <header className="ui-page-header">
                <div>
                    <h1>Facturación</h1>
                    <p>Emite comprobantes electrónicos y consulta los del día.</p>
                </div>
            </header>

            {ambientePruebas && (
                <p className="ui-msg is-error">
                    Ambiente de PRUEBAS: las facturas no tienen validez tributaria.
                </p>
            )}

            <section className="ui-section">
                <div className="ui-section-head">
                    <div>
                        <h2>Pendientes de facturar</h2>
                        <p>{pendientes.length} pedido(s) sin comprobante</p>
                    </div>
                    <div className="ui-row">
                        <select className="ui-select" value={filtro} onChange={e => setFiltro(e.target.value)}>
                            <option value="hoy">Hoy</option>
                            <option value="semana">Últimos 7 días</option>
                            <option value="todas">Todos los pendientes</option>
                        </select>
                        <button
                            className="ui-btn ui-btn-secondary ui-btn-sm"
                            onClick={alternarTodos}
                            disabled={pendientes.length === 0}
                        >
                            {seleccion.length === pendientes.length && pendientes.length > 0
                                ? 'Quitar selección'
                                : 'Seleccionar todos'}
                        </button>
                        <button
                            className="ui-btn ui-btn-primary ui-btn-sm"
                            onClick={facturarSeleccion}
                            disabled={seleccion.length === 0 || cargando}
                        >
                            Facturar {seleccion.length > 0 ? `(${seleccion.length})` : ''}
                        </button>
                    </div>
                </div>

                <div className="ui-table-wrap">
                    <table className="ui-table">
                        <thead>
                            <tr>
                                <th style={{ width: 36 }}></th>
                                <th>Pedido</th>
                                <th>Fecha del pedido</th>
                                <th>Cliente</th>
                                <th>Método</th>
                                <th className="is-right">Total</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody>
                            {pendientes.length === 0 ? (
                                <tr>
                                    <td colSpan="7">
                                        <div className="ui-empty">
                                            {cargando ? 'Cargando...' : 'No hay pedidos pendientes de facturar.'}
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                pendientes.map(p => (
                                    <tr key={p.pedido_id}>
                                        <td>
                                            <input
                                                type="checkbox"
                                                checked={seleccion.includes(p.pedido_id)}
                                                onChange={() => alternar(p.pedido_id)}
                                            />
                                        </td>
                                        <td>
                                            <strong>#{p.pedido_id}</strong>
                                            {!esDeHoy(p.fecha) && (
                                                <span className="ui-badge is-warning" style={{ marginLeft: 6 }}>
                                                    de otro día
                                                </span>
                                            )}
                                        </td>
                                        <td>{new Date(p.fecha).toLocaleString()}</td>
                                        <td>{p.cliente || 'Consumidor final'}</td>
                                        <td><span className="ui-badge">{p.metodo_pago || '—'}</span></td>
                                        <td className="is-right is-mono">{money(p.total)}</td>
                                        <td>
                                            <button
                                                className="ui-btn ui-btn-secondary ui-btn-sm"
                                                onClick={() => abrirModal(p)}
                                            >
                                                Con datos
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {mensaje && (
                    <div className="ui-section-body tight">
                        <p className={`ui-msg ${esError ? 'is-error' : 'is-ok'}`}>{mensaje}</p>
                    </div>
                )}
            </section>

            <section className="ui-section">
                <div className="ui-section-head">
                    <div>
                        <h2>Facturas de hoy</h2>
                        <p>{emitidas.length} comprobante(s) emitidos</p>
                    </div>
                </div>
                <div className="ui-table-wrap">
                    <table className="ui-table">
                        <thead>
                            <tr>
                                <th>Número</th>
                                <th>Pedido</th>
                                <th>Cliente</th>
                                <th>Estado SRI</th>
                                <th className="is-right">Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            {emitidas.length === 0 ? (
                                <tr>
                                    <td colSpan="5"><div className="ui-empty">Todavía no hay facturas emitidas hoy.</div></td>
                                </tr>
                            ) : (
                                emitidas.map(f => (
                                    <tr key={f.id}>
                                        <td><strong>{f.numero}</strong></td>
                                        <td>#{f.pedido_id}</td>
                                        <td>{f.nombre_factura}</td>
                                        <td>
                                            <span className={`ui-badge ${f.estado_sri === 'AUTORIZADO' ? 'is-success' : 'is-danger'}`}>
                                                {f.estado_sri || f.estado}
                                            </span>
                                        </td>
                                        <td className="is-right is-mono">{money(f.total)}</td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </section>

            {modal && (
                <div className="ui-modal-overlay">
                    <div className="ui-modal">
                        <div className="ui-modal-head">
                            <h2>Facturar pedido #{modal.pedido_id} con datos</h2>
                        </div>
                        <div className="ui-modal-body">
                            <form className="ui-form" onSubmit={emitirConDatos}>
                                <div className="ui-field">
                                    <label>Tipo de identificación</label>
                                    <select
                                        className="ui-select"
                                        value={form.tipo}
                                        onChange={(e) => setForm({ ...form, tipo: e.target.value })}
                                    >
                                        <option value="cedula">Cédula</option>
                                        <option value="ruc">RUC</option>
                                        <option value="pasaporte">Pasaporte</option>
                                    </select>
                                </div>
                                <div className="ui-field">
                                    <label>Identificación</label>
                                    <input
                                        className="ui-input"
                                        value={form.identificacion}
                                        onChange={(e) => setForm({ ...form, identificacion: e.target.value })}
                                        required
                                    />
                                </div>
                                <div className="ui-field">
                                    <label>Nombre o razón social</label>
                                    <input
                                        className="ui-input"
                                        value={form.nombre}
                                        onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                                        required
                                    />
                                </div>
                                <div className="ui-field">
                                    <label>Correo (opcional)</label>
                                    <input
                                        className="ui-input"
                                        type="email"
                                        value={form.email}
                                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                                    />
                                </div>
                                <div className="ui-row" style={{ justifyContent: 'flex-end' }}>
                                    <button type="button" className="ui-btn ui-btn-secondary" onClick={() => setModal(null)}>
                                        Cancelar
                                    </button>
                                    <button type="submit" className="ui-btn ui-btn-primary" disabled={cargando}>
                                        {cargando ? 'Emitiendo...' : 'Emitir factura'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default FacturacionPage;
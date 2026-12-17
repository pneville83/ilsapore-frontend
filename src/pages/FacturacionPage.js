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

const paramsPendientes = (filtro, rango) => {
    if (filtro === 'semana') {
        return { desde: isoDia(restarDias(6)), hasta: isoDia(new Date()) };
    }
    if (filtro === 'todas') return { todas: true };
    if (filtro === 'rango') return { desde: rango.desde, hasta: rango.hasta };
    return {};
};

const paramsEmitidas = (filtroEmitidas, rango) => {
    const hoy = new Date();
    switch (filtroEmitidas) {
        case 'ayer': {
            const a = isoDia(restarDias(1));
            return { desde: a, hasta: a };
        }
        case 'semana':
            return { desde: isoDia(restarDias(6)), hasta: isoDia(hoy) };
        case 'mes':
            return {
                desde: isoDia(new Date(hoy.getFullYear(), hoy.getMonth(), 1)),
                hasta: isoDia(hoy),
            };
        case 'todas':
            return { desde: '2000-01-01', hasta: isoDia(hoy) };
        case 'rango':
            return { desde: rango.desde, hasta: rango.hasta };
        case 'hoy':
        default:
            return { desde: isoDia(hoy), hasta: isoDia(hoy) };
    }
};

function FacturacionPage() {
    const [filtro, setFiltro] = useState('hoy');
    const [rangoPendiente, setRangoPendiente] = useState({
        desde: isoDia(new Date()),
        hasta: isoDia(new Date()),
    });

    const [filtroEmitidas, setFiltroEmitidas] = useState('todas');
    const [rangoEmitidas, setRangoEmitidas] = useState({
        desde: isoDia(new Date()),
        hasta: isoDia(new Date()),
    });

    const [pendientes, setPendientes] = useState([]);
    const [seleccion, setSeleccion] = useState([]);
    const [emitidas, setEmitidas] = useState([]);
    const [config, setConfig] = useState(null);
    const [mensaje, setMensaje] = useState('');
    const [esError, setEsError] = useState(false);
    const [cargando, setCargando] = useState(false);
    const [procesando, setProcesando] = useState(null);
    const [modal, setModal] = useState(null);
    const [form, setForm] = useState({ tipo: 'cedula', identificacion: '', nombre: '', email: '' });

    const cargar = useCallback(async () => {
        setCargando(true);
        setMensaje('');
        try {
            const pendParams = paramsPendientes(filtro, rangoPendiente);
            const factParams = paramsEmitidas(filtroEmitidas, rangoEmitidas);

            const [pend, fact, cfg] = await Promise.all([
                api.getFacturasPendientes(pendParams),
                api.getFacturas(factParams),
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
    }, [
        filtro,
        rangoPendiente.desde,
        rangoPendiente.hasta,
        filtroEmitidas,
        rangoEmitidas.desde,
        rangoEmitidas.hasta,
    ]);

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
        const total = seleccion.length;
        const ok = window.confirm(
            `¿Facturar ${total} pedido(s) como CONSUMIDOR FINAL?\n\n` +
            `La fecha de la factura será la de hoy (${isoDia(new Date())}).`
        );
        if (!ok) return;

        const resultados = [];
        setMensaje('');
        setEsError(false);

        for (let i = 0; i < seleccion.length; i++) {
            const pedidoId = seleccion[i];
            setProcesando({
                titulo: `Emitiendo factura ${i + 1} de ${total}...`,
                detalle: `Pedido #${pedidoId} · no cierres esta ventana`,
            });
            try {
                const r = await api.emitirFactura(pedidoId, { tipo_identificacion: 'consumidor_final' });
                resultados.push({ pedidoId, ok: true, numero: r.data.numero });
            } catch (err) {
                resultados.push({
                    pedidoId,
                    ok: false,
                    error: err.response?.data?.detail || 'Error desconocido',
                });
            }
        }

        setProcesando(null);

        const bien = resultados.filter(r => r.ok).length;
        const mal = resultados.length - bien;
        const detalleErrores = resultados
            .filter(r => !r.ok)
            .map(r => `#${r.pedidoId}: ${r.error}`)
            .join(' | ');

        setMensaje(
            mal === 0
                ? `${bien} factura(s) emitidas y autorizadas.`
                : `${bien} emitidas, ${mal} con error. ${detalleErrores}`
        );
        setEsError(mal > 0);
        await cargar();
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

        setProcesando({
            titulo: 'Emitiendo factura...',
            detalle: `Pedido #${modal.pedido_id} · no cierres esta ventana`,
        });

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
            setProcesando(null);
        }
    };

    const ambientePruebas = config && config.ambiente === '1';

    return (
        <div className="ui-page">
            <header className="ui-page-header">
                <div>
                    <h1>Facturación</h1>
                    <p>Emite comprobantes electrónicos y consulta los facturados.</p>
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
                        <select
                            className="ui-select"
                            value={filtro}
                            onChange={e => setFiltro(e.target.value)}
                            disabled={!!procesando}
                        >
                            <option value="hoy">Hoy</option>
                            <option value="semana">Últimos 7 días</option>
                            <option value="todas">Todos los pendientes</option>
                            <option value="rango">Rango de fechas</option>
                        </select>
                        {filtro === 'rango' && (
                            <>
                                <input
                                    type="date"
                                    className="ui-input"
                                    value={rangoPendiente.desde}
                                    onChange={e => setRangoPendiente(prev => ({ ...prev, desde: e.target.value }))}
                                    disabled={!!procesando}
                                    style={{ maxWidth: 150 }}
                                    aria-label="Fecha desde"
                                />
                                <span>al</span>
                                <input
                                    type="date"
                                    className="ui-input"
                                    value={rangoPendiente.hasta}
                                    onChange={e => setRangoPendiente(prev => ({ ...prev, hasta: e.target.value }))}
                                    disabled={!!procesando}
                                    style={{ maxWidth: 150 }}
                                    aria-label="Fecha hasta"
                                />
                            </>
                        )}
                        <button
                            className="ui-btn ui-btn-secondary ui-btn-sm"
                            onClick={alternarTodos}
                            disabled={pendientes.length === 0 || !!procesando}
                        >
                            {seleccion.length === pendientes.length && pendientes.length > 0
                                ? 'Quitar selección'
                                : 'Seleccionar todos'}
                        </button>
                        <button
                            className="ui-btn ui-btn-primary ui-btn-sm"
                            onClick={facturarSeleccion}
                            disabled={seleccion.length === 0 || !!procesando || cargando}
                        >
                            {procesando ? 'Facturando...' : `Facturar ${seleccion.length > 0 ? `(${seleccion.length})` : ''}`}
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
                            {cargando ? (
                                <tr>
                                    <td colSpan="7">
                                        <div className="ui-inline-loading">
                                            <div className="ui-spinner" />
                                            <span>Cargando pedidos pendientes...</span>
                                        </div>
                                    </td>
                                </tr>
                            ) : pendientes.length === 0 ? (
                                <tr>
                                    <td colSpan="7">
                                        <div className="ui-empty">No hay pedidos pendientes de facturar.</div>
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
                                                disabled={!!procesando}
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
                                                disabled={!!procesando}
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
                        <h2>Facturas emitidas</h2>
                        <p>{emitidas.length} comprobante(s)</p>
                    </div>
                    <div className="ui-row">
                        <select
                            className="ui-select"
                            value={filtroEmitidas}
                            onChange={e => setFiltroEmitidas(e.target.value)}
                        >
                            <option value="todas">Todas</option>
                            <option value="hoy">Hoy</option>
                            <option value="ayer">Ayer</option>
                            <option value="semana">Últimos 7 días</option>
                            <option value="mes">Este mes</option>
                            <option value="rango">Rango de fechas</option>
                        </select>
                        {filtroEmitidas === 'rango' && (
                            <>
                                <input
                                    type="date"
                                    className="ui-input"
                                    value={rangoEmitidas.desde}
                                    onChange={e => setRangoEmitidas(prev => ({ ...prev, desde: e.target.value }))}
                                    style={{ maxWidth: 150 }}
                                    aria-label="Fecha desde"
                                />
                                <span>al</span>
                                <input
                                    type="date"
                                    className="ui-input"
                                    value={rangoEmitidas.hasta}
                                    onChange={e => setRangoEmitidas(prev => ({ ...prev, hasta: e.target.value }))}
                                    style={{ maxWidth: 150 }}
                                    aria-label="Fecha hasta"
                                />
                            </>
                        )}
                    </div>
                </div>
                <div className="ui-table-wrap">
                    <table className="ui-table">
                        <thead>
                            <tr>
                                <th>Número</th>
                                <th>Fecha</th>
                                <th>Pedido</th>
                                <th>Cliente</th>
                                <th>Estado SRI</th>
                                <th className="is-right">Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            {emitidas.length === 0 ? (
                                <tr>
                                    <td colSpan="6"><div className="ui-empty">No hay facturas para ese filtro.</div></td>
                                </tr>
                            ) : (
                                emitidas.map(f => (
                                    <tr key={f.id}>
                                        <td><strong>{f.numero}</strong></td>
                                        <td>{new Date(f.fecha).toLocaleString()}</td>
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

            {procesando && (
                <div className="ui-overlay">
                    <div className="ui-overlay-box">
                        <div className="ui-spinner lg" />
                        <div className="ui-overlay-text">
                            <strong>{procesando.titulo}</strong>
                            <span>{procesando.detalle}</span>
                        </div>
                    </div>
                </div>
            )}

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
                                    <button type="submit" className="ui-btn ui-btn-primary" disabled={!!procesando}>
                                        {procesando ? 'Emitiendo...' : 'Emitir factura'}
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
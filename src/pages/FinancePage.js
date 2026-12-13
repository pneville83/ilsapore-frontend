// frontend/src/pages/FinancePage.js

import React, { useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import DatePicker from 'react-datepicker';
import './FinancePage.css';
import ResumenDia from '../components/ResumenDia';
import Liquidaciones from '../components/Liquidaciones';
import RegistrarCompra from '../components/RegistrarCompra';
import AporteEfectivo from '../components/AporteEfectivo';
import { getLocationFilter } from '../utils/sessionUtils';

const isoDia = (d) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dia = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${dia}`;
};

function FinancePage() {
    const [saldosCaja, setSaldosCaja] = useState(null);
    const [historial, setHistorial] = useState([]);
    const [statusMessage, setStatusMessage] = useState('');
    const [statusTipo, setStatusTipo] = useState('');
    const [descripcion, setDescripcion] = useState('');
    const [monto, setMonto] = useState('');
    const [cuenta, setCuenta] = useState('Efectivo');
    const [tipoGasto, setTipoGasto] = useState('negocio');
    const [refreshKey, setRefreshKey] = useState(0);
    const [editingTransaction, setEditingTransaction] = useState(null);
    const [startDate, setStartDate] = useState(null);
    const [endDate, setEndDate] = useState(null);
    const [metodoFiltro, setMetodoFiltro] = useState('');

    const selectedLocationId = getLocationFilter();
    const userInfo = JSON.parse(localStorage.getItem('userInfo'));
    const userRole = userInfo ? userInfo.rol : null;

    const fetchData = useCallback(async () => {
        if (userRole === 'superadmin' && !selectedLocationId) {
            setSaldosCaja(null);
            setHistorial([]);
            setStatusMessage('Selecciona una ubicación para ver los datos.');
            setStatusTipo('error');
            return;
        }

        try {
            setStatusMessage('');

            const filtros = {};
            if (selectedLocationId) filtros.ubicacion_id = parseInt(selectedLocationId, 10);
            if (startDate) filtros.desde = isoDia(new Date(startDate));
            if (endDate) filtros.hasta = isoDia(new Date(endDate));
            if (metodoFiltro) filtros.metodo = metodoFiltro;

            const historialRes = await api.getMovimientos(filtros);
            setHistorial(historialRes.data);

            try {
                const cajaRes = await api.getSaldosCaja();
                setSaldosCaja(cajaRes.data.saldos);
            } catch (e) {
                setSaldosCaja(null);
            }
        } catch (error) {
            setStatusMessage('Error al cargar datos.');
            setStatusTipo('error');
        }
    }, [startDate, endDate, metodoFiltro, userRole, selectedLocationId]);

    useEffect(() => { fetchData(); }, [fetchData]);

    const refrescarTodo = () => {
        fetchData();
        setRefreshKey(k => k + 1);
    };

    const handleSubmitEgreso = async (e) => {
        e.preventDefault();
        if (!descripcion || !monto) return;
        if (userRole === 'superadmin' && !selectedLocationId) {
            setStatusMessage('Selecciona una ubicación antes de registrar un gasto.');
            setStatusTipo('error');
            return;
        }
        try {
            await api.crearGasto({
                descripcion,
                monto: parseFloat(monto),
                tipo: tipoGasto,
                metodo_pago: cuenta,
                ubicacion_id: userRole === 'superadmin' ? parseInt(selectedLocationId, 10) : undefined,
            });
            setStatusMessage(tipoGasto === 'personal' ? 'Retiro personal registrado.' : 'Gasto del negocio registrado.');
            setStatusTipo('ok');
            setDescripcion('');
            setMonto('');
            refrescarTodo();
        } catch (error) {
            setStatusMessage(error.response?.data?.detail || 'Error al registrar el egreso.');
            setStatusTipo('error');
        }
    };

    const handleEdit = (transaccion) => { setEditingTransaction({ ...transaccion }); };

    const handleUpdate = async (e) => {
        if (e && e.preventDefault) e.preventDefault();
        try {
            await api.actualizarTransaccion(editingTransaction.id, {
                descripcion: editingTransaction.descripcion,
                monto: editingTransaction.monto,
                cuenta: editingTransaction.cuenta,
            });
            setStatusMessage('Movimiento actualizado.');
            setStatusTipo('ok');
            setEditingTransaction(null);
            refrescarTodo();
        } catch (error) {
            setStatusMessage('Error al actualizar el movimiento.');
            setStatusTipo('error');
        }
    };

    const handleDelete = async (transaccion) => {
        const confirmMessage = transaccion.pedido_id
            ? `¿Cancelar el Pedido #${transaccion.pedido_id}? Se eliminarán el pedido y sus transacciones.`
            : `¿Eliminar el movimiento "${transaccion.descripcion}"?`;
        if (window.confirm(confirmMessage)) {
            try {
                await api.eliminarTransaccion(transaccion.id);
                setStatusMessage('Operación realizada.');
                setStatusTipo('ok');
                refrescarTodo();
            } catch (error) {
                setStatusMessage('Error al eliminar.');
                setStatusTipo('error');
            }
        }
    };

    const formatCurrency = (value) => `$${(parseFloat(value) || 0).toFixed(2)}`;
    const clearFilters = () => { setStartDate(null); setEndDate(null); setMetodoFiltro(''); };
    const metodoDeCuenta = (etiqueta) => (etiqueta === 'Efectivo' ? 'efectivo' : 'transferencia');
    const disponibleActual = saldosCaja ? (parseFloat(saldosCaja[metodoDeCuenta(cuenta)]) || 0) : null;

    const saldos = saldosCaja ? [
        { label: 'Efectivo', value: saldosCaja.efectivo },
        { label: 'Banco', value: saldosCaja.transferencia },
        {
            label: 'Pendiente de liquidar',
            value: (parseFloat(saldosCaja.tarjeta) || 0) + (parseFloat(saldosCaja.pedidosya) || 0),
        },
    ] : [];

    return (
        <div className="ui-page">
            <header className="ui-page-header">
                <div>
                    <h1>Finanzas</h1>
                    <p>Caja, gastos, compras y liquidaciones de la sede.</p>
                </div>
            </header>

            <ResumenDia refreshKey={refreshKey} />

            {saldos.length > 0 && (
                <section className="ui-section">
                    <div className="ui-section-head">
                        <div>
                            <h2>Disponible ahora</h2>
                            <p>Lo que puedes usar hoy y lo que espera liquidación.</p>
                        </div>
                    </div>
                    <div className="ui-section-body tight">
                        <div className="ui-grid ui-grid-kpi">
                            {saldos.map(s => (
                                <div key={s.label} className="ui-kpi">
                                    <span className="ui-kpi-label">{s.label}</span>
                                    <span className={`ui-kpi-value ${(parseFloat(s.value) || 0) < 0 ? 'is-negative' : ''}`}>
                                        {formatCurrency(s.value)}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>
            )}

            <div className="ui-grid ui-grid-3">
                <AporteEfectivo onDone={refrescarTodo} />
                <Liquidaciones onDone={refrescarTodo} />
                <RegistrarCompra onDone={refrescarTodo} />
            </div>

            <div className="ui-split">
                <section className="ui-section">
                    <div className="ui-section-head">
                        <div>
                            <h2>Registrar egreso</h2>
                            <p>Gasto del negocio o retiro personal.</p>
                        </div>
                    </div>
                    <div className="ui-section-body">
                        <form className="ui-form" onSubmit={handleSubmitEgreso}>
                            <div className="ui-field">
                                <label>Descripción</label>
                                <textarea
                                    className="ui-textarea"
                                    value={descripcion}
                                    onChange={(e) => setDescripcion(e.target.value)}
                                    placeholder="Ej: pago de luz, compra de hielo..."
                                    required
                                />
                            </div>

                            <div className="ui-field">
                                <label>Monto ($)</label>
                                <input
                                    className="ui-input"
                                    type="number"
                                    step="0.01"
                                    value={monto}
                                    onChange={(e) => setMonto(e.target.value)}
                                    placeholder="0.00"
                                    required
                                />
                            </div>

                            <div className="ui-field">
                                <label>Tipo</label>
                                <select className="ui-select" value={tipoGasto} onChange={(e) => setTipoGasto(e.target.value)}>
                                    <option value="negocio">Del negocio</option>
                                    <option value="personal">Personal (retiro)</option>
                                </select>
                            </div>

                            <div className="ui-field">
                                <label>Pagar desde</label>
                                <select className="ui-select" value={cuenta} onChange={(e) => setCuenta(e.target.value)}>
                                    <option value="Efectivo">Efectivo</option>
                                    <option value="Banco">Banco</option>
                                </select>
                                {disponibleActual !== null && (
                                    <span className={`ui-hint-inline ${disponibleActual > 0 ? 'is-ok' : 'is-bad'}`}>
                                        Disponible: <strong>{formatCurrency(disponibleActual)}</strong>
                                    </span>
                                )}
                            </div>

                            <button type="submit" className="ui-btn ui-btn-primary ui-btn-block">
                                Guardar egreso
                            </button>

                            {statusMessage && (
                                <p className={`ui-msg ${statusTipo === 'error' ? 'is-error' : 'is-ok'}`}>
                                    {statusMessage}
                                </p>
                            )}
                        </form>
                    </div>
                </section>

                <section className="ui-section">
                    <div className="ui-section-head">
                        <div>
                            <h2>Movimientos</h2>
                            <p>Pagos, liquidaciones y ajustes.</p>
                        </div>
                        <div className="ui-row">
                            <DatePicker
                                selected={startDate}
                                onChange={date => setStartDate(date)}
                                isClearable
                                placeholderText="Desde"
                                dateFormat="dd/MM/yyyy"
                                className="ui-input"
                            />
                            <DatePicker
                                selected={endDate}
                                onChange={date => setEndDate(date)}
                                isClearable
                                placeholderText="Hasta"
                                dateFormat="dd/MM/yyyy"
                                className="ui-input"
                            />
                            <select className="ui-select" value={metodoFiltro} onChange={e => setMetodoFiltro(e.target.value)}>
                                <option value="">Todos</option>
                                <option value="efectivo">Efectivo</option>
                                <option value="transferencia">Transferencia</option>
                                <option value="tarjeta">Tarjeta</option>
                                <option value="pedidosya">Pedidos Ya</option>
                            </select>
                            <button type="button" className="ui-btn ui-btn-secondary ui-btn-sm" onClick={clearFilters}>
                                Limpiar
                            </button>
                        </div>
                    </div>

                    <div className="ui-table-wrap">
                        <table className="ui-table">
                            <thead>
                                <tr>
                                    <th>Fecha</th>
                                    <th>Descripción</th>
                                    <th>Método</th>
                                    <th className="is-right">Monto</th>
                                    <th></th>
                                </tr>
                            </thead>
                            <tbody>
                                {historial.length === 0 ? (
                                    <tr>
                                        <td colSpan="5">
                                            <div className="ui-empty">No hay movimientos con los filtros actuales.</div>
                                        </td>
                                    </tr>
                                ) : (
                                    historial.map(t => {
                                        const montoNum = parseFloat(t.monto) || 0;
                                        const esSalida = montoNum < 0;
                                        const protegido = t.cuenta === 'LIQUIDACION'
                                            || /^W\d+/i.test(t.cuenta || '');

                                        return (
                                            <tr key={t.id}>
                                                <td style={{ whiteSpace: 'nowrap' }}>
                                                    {new Date(t.fecha).toLocaleString()}
                                                </td>
                                                <td>
                                                    <div>{t.descripcion}</div>
                                                    {t.productos && t.productos.length > 0 && (
                                                        <div className="ui-kpi-hint" style={{ marginTop: 4 }}>
                                                            {t.productos.map((p, i) => (
                                                                <span key={i}>
                                                                    {p.cantidad}x {p.nombre}
                                                                    {p.nombre_variacion ? ` (${p.nombre_variacion})` : ''}
                                                                    {i < t.productos.length - 1 ? ' · ' : ''}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    )}
                                                </td>
                                                <td>
                                                    <span className="ui-badge">{t.tipo}</span>
                                                    {t.cuenta === 'LIQUIDACION' && (
                                                        <span className="ui-badge is-warning" style={{ marginLeft: 6 }}>liquidación</span>
                                                    )}
                                                </td>
                                                <td className="is-right is-mono">
                                                    <span
                                                        className={esSalida ? 'ui-kpi-value is-negative' : 'ui-kpi-value is-positive'}
                                                        style={{ fontSize: '0.92rem' }}
                                                    >
                                                        {esSalida ? '−' : '+'} {formatCurrency(Math.abs(montoNum))}
                                                    </span>
                                                </td>
                                                <td>
                                                    {protegido ? (
                                                        <div className="ui-row" style={{ justifyContent: 'flex-end' }}>
                                                            <span className="ui-badge">Protegido</span>
                                                        </div>
                                                    ) : (
                                                        <div className="ui-row" style={{ gap: 6, justifyContent: 'flex-end' }}>
                                                            <button className="ui-btn ui-btn-secondary ui-btn-sm" onClick={() => handleEdit(t)}>
                                                                Editar
                                                            </button>
                                                            <button className="ui-btn ui-btn-danger ui-btn-sm" onClick={() => handleDelete(t)}>
                                                                Eliminar
                                                            </button>
                                                        </div>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>
            </div>

            {editingTransaction && (
                <div className="ui-modal-overlay">
                    <div className="ui-modal">
                        <div className="ui-modal-head">
                            <h2>Editar movimiento #{editingTransaction.id}</h2>
                        </div>
                        <div className="ui-modal-body">
                            <form className="ui-form" onSubmit={handleUpdate}>
                                <div className="ui-field">
                                    <label>Descripción</label>
                                    <textarea
                                        className="ui-textarea"
                                        value={editingTransaction.descripcion}
                                        onChange={(e) => setEditingTransaction({ ...editingTransaction, descripcion: e.target.value })}
                                        required
                                        disabled={editingTransaction.tipo === 'Ingreso'}
                                    />
                                </div>
                                <div className="ui-field">
                                    <label>Monto ($)</label>
                                    <input
                                        className="ui-input"
                                        type="number"
                                        step="0.01"
                                        value={editingTransaction.monto}
                                        onChange={(e) => setEditingTransaction({ ...editingTransaction, monto: e.target.value })}
                                        required
                                    />
                                </div>
                                <div className="ui-field">
                                    <label>Cuenta</label>
                                    <select
                                        className="ui-select"
                                        value={editingTransaction.cuenta}
                                        onChange={(e) => setEditingTransaction({ ...editingTransaction, cuenta: e.target.value })}
                                    >
                                        <option value="Efectivo">Efectivo</option>
                                        <option value="Transferencia">Transferencia</option>
                                        <option value="Tarjeta">Tarjeta</option>
                                        <option value="Pedidos Ya">Pedidos Ya</option>
                                    </select>
                                </div>
                                <div className="ui-row" style={{ justifyContent: 'flex-end', marginTop: 4 }}>
                                    <button type="button" className="ui-btn ui-btn-secondary" onClick={() => setEditingTransaction(null)}>
                                        Cancelar
                                    </button>
                                    <button type="submit" className="ui-btn ui-btn-primary">
                                        Guardar cambios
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

export default FinancePage;
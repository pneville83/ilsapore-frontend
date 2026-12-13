// frontend/src/pages/FinancePage.js

import React, { useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import DatePicker from 'react-datepicker';
import './FinancePage.css';
import ResumenDia from '../components/ResumenDia';
import Liquidaciones from '../components/Liquidaciones';
import RegistrarCompra from '../components/RegistrarCompra';
import AporteEfectivo from '../components/AporteEfectivo';
// Se importa la utilidad de sesión para leer el filtro de ubicación
import { getLocationFilter } from '../utils/sessionUtils'; 

function FinancePage() {
    // --- Estados del componente ---
    const [saldosCaja, setSaldosCaja] = useState(null);
    const [historial, setHistorial] = useState([]);
    const [statusMessage, setStatusMessage] = useState('');
    const [descripcion, setDescripcion] = useState('');
    const [monto, setMonto] = useState('');
    const [cuenta, setCuenta] = useState('Efectivo');
    const [tipoGasto, setTipoGasto] = useState('negocio');
    const [refreshKey, setRefreshKey] = useState(0);
    const [editingTransaction, setEditingTransaction] = useState(null);
    const [startDate, setStartDate] = useState(null);
    const [endDate, setEndDate] = useState(null);
    const [cuentaFiltro, setCuentaFiltro] = useState('');

    // Se obtiene el ID de la ubicación y el rol del usuario directamente
    const selectedLocationId = getLocationFilter(); 
    const userInfo = JSON.parse(localStorage.getItem('userInfo'));
    const userRole = userInfo ? userInfo.rol : null;

    // --- Lógica de carga de datos ---
    const fetchData = useCallback(async () => {
        // Si es superadmin y no ha elegido local, muestra un mensaje y no carga datos.
        if (userRole === 'superadmin' && !selectedLocationId) {
            setSaldosCaja(null);
            setHistorial([]);
            setStatusMessage('Por favor, selecciona una ubicación para ver los datos.');
            return;
        }

        try {
            setStatusMessage('Cargando datos...');

            const filtros = {
                ubicacion_id: selectedLocationId 
            };
            if (startDate && endDate) {
                const startOfDay = new Date(startDate);
                startOfDay.setHours(0, 0, 0, 0);
                const endOfDay = new Date(endDate);
                endOfDay.setHours(23, 59, 59, 999);
                filtros.fecha_inicio = startOfDay.toISOString();
                filtros.fecha_fin = endOfDay.toISOString();
            }
            if (cuentaFiltro) {
                filtros.cuenta = cuentaFiltro;
            }

            const historialRes = await api.getHistorialTransacciones(filtros);
            setHistorial(historialRes.data);

            // Saldo real disponible por método (para validar antes de gastar)
            try {
                const cajaRes = await api.getSaldosCaja();
                setSaldosCaja(cajaRes.data.saldos);
            } catch (e) {
                console.warn('No se pudo cargar el saldo de caja:', e.message);
                setSaldosCaja(null);
            }

            setStatusMessage('');
        } catch (error) { 
            console.error("Error al cargar datos financieros:", error);
            setStatusMessage('Error al cargar datos.'); 
        }
    }, [startDate, endDate, cuentaFiltro, userRole, selectedLocationId]);

    useEffect(() => { 
        fetchData();
    }, [fetchData]);

    // --- Manejadores de eventos ---
    const handleSubmitEgreso = async (e) => {
        e.preventDefault();
        if (!descripcion || !monto) return alert('Por favor, complete todos los campos.');
        if (userRole === 'superadmin' && !selectedLocationId) {
            return alert('Como Super Admin, por favor selecciona una ubicación para registrar el egreso.');
        }
        try {
            await api.crearGasto({
                descripcion,
                monto: parseFloat(monto),
                tipo: tipoGasto,
                metodo_pago: cuenta,
                ubicacion_id: userRole === 'superadmin' ? parseInt(selectedLocationId, 10) : undefined,
            });

            setStatusMessage(
                tipoGasto === 'personal'
                    ? 'Retiro personal registrado.'
                    : 'Gasto del negocio registrado.'
            );
            setDescripcion('');
            setMonto('');
            fetchData();
            setRefreshKey(k => k + 1);
        } catch (error) { 
            console.error("Error al registrar egreso:", error);
            setStatusMessage(error.response?.data?.detail || 'Error al registrar el egreso.'); 
        }
    };

    const handleEdit = (transaccion) => { setEditingTransaction({ ...transaccion }); };

    const handleUpdate = async (e) => {
        e.preventDefault();
        try {
            await api.actualizarTransaccion(editingTransaction.id, {
                descripcion: editingTransaction.descripcion,
                monto: editingTransaction.monto,
                cuenta: editingTransaction.cuenta
            });
            setStatusMessage('Transacción actualizada con éxito.');
            setEditingTransaction(null);
            fetchData();
        } catch (error) { setStatusMessage('Error al actualizar la transacción.'); }
    };
    
    const handleDelete = async (transaccion) => {
        const confirmMessage = transaccion.tipo === 'Ingreso' 
            ? `¿Estás seguro de que quieres CANCELAR el Pedido #${transaccion.pedido_id}?\n\nEsta acción eliminará el pedido y sus transacciones asociadas. Es irreversible.`
            : `¿Estás seguro de que quieres eliminar el gasto "${transaccion.descripcion}"?`;
        if (window.confirm(confirmMessage)) {
            try {
                await api.eliminarTransaccion(transaccion.id);
                setStatusMessage('Operación realizada con éxito.');
                fetchData();
                setRefreshKey(k => k + 1);
            } catch (error) { setStatusMessage('Error al eliminar.'); }
        }
    };

    const formatCurrency = (value) => `$${(parseFloat(value) || 0).toFixed(2)}`;
    
    const clearFilters = () => {
        setStartDate(null);
        setEndDate(null);
        setCuentaFiltro('');
    };

    // Traduce la etiqueta del selector al método interno.
    // Solo existen dos cajas: efectivo y banco (transferencia).
    const metodoDeCuenta = (etiqueta) => (etiqueta === 'Efectivo' ? 'efectivo' : 'transferencia');

    const disponibleActual = saldosCaja
        ? (parseFloat(saldosCaja[metodoDeCuenta(cuenta)]) || 0)
        : null;

    const refrescarTodo = () => {
        fetchData();
        setRefreshKey(k => k + 1);
    };

    return (
        <div>
            {editingTransaction && (
                <div className="edit-modal-overlay">
                    <div className="edit-modal">
                        <h2>Editar Transacción #{editingTransaction.id}</h2>
                        <form onSubmit={handleUpdate}>
                            <label>Descripción:</label>
                            <textarea value={editingTransaction.descripcion} onChange={(e) => setEditingTransaction({...editingTransaction, descripcion: e.target.value})} required rows="3" disabled={editingTransaction.tipo === 'Ingreso'} />
                            <label>Monto ($):</label>
                            <input type="number" step="0.01" value={editingTransaction.monto} onChange={(e) => setEditingTransaction({...editingTransaction, monto: e.target.value})} required />
                            <label>Cuenta:</label>
                            <select value={editingTransaction.cuenta} onChange={(e) => setEditingTransaction({...editingTransaction, cuenta: e.target.value})}>
                                <option value="Efectivo">Efectivo</option>
                                <option value="Transferencia">Transferencia</option>
                                <option value="Tarjeta">Tarjeta</option>
                                <option value="Pedidos Ya">Pedidos Ya</option>
                            </select>
                            <div className="edit-modal-buttons">
                                <button type="submit">Guardar Cambios</button>
                                <button type="button" onClick={() => setEditingTransaction(null)} style={{backgroundColor: 'var(--secondary-color)'}}>Cancelar</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <h1>Finanzas y Saldos de Cuentas</h1>
            <ResumenDia refreshKey={refreshKey} />

            {saldosCaja && (
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', margin: '12px 0 20px' }}>
                    {[
                        { etiqueta: 'Efectivo', valor: saldosCaja.efectivo },
                        { etiqueta: 'Banco', valor: saldosCaja.transferencia },
                        {
                            etiqueta: 'Pendiente de liquidar',
                            valor: (parseFloat(saldosCaja.tarjeta) || 0) + (parseFloat(saldosCaja.pedidosya) || 0),
                        },
                    ].map(c => (
                        <div key={c.etiqueta} style={{
                            padding: '10px 14px',
                            borderRadius: '10px',
                            background: '#f7f7f9',
                            minWidth: '170px',
                        }}>
                            <div style={{ fontSize: '0.72rem', color: '#666', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                                {c.etiqueta}
                            </div>
                            <div style={{
                                fontSize: '1.2rem',
                                fontWeight: 700,
                                color: (parseFloat(c.valor) || 0) < 0 ? '#c62828' : '#222',
                            }}>
                                {formatCurrency(c.valor)}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'flex-start' }}>
                <div style={{ flex: '1 1 380px' }}>
                    <AporteEfectivo onDone={refrescarTodo} />
                </div>
                <div style={{ flex: '1 1 380px' }}>
                    <Liquidaciones onDone={refrescarTodo} />
                </div>
                <div style={{ flex: '1 1 380px' }}>
                    <RegistrarCompra onDone={refrescarTodo} />
                </div>
            </div>

            <div className="finance-layout">
                <div className="new-expense-panel">
                    <h2>Registrar Egreso/Gasto</h2>
                    <form onSubmit={handleSubmitEgreso}>
                        <label>Descripción:</label>
                        <textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} required rows="3" />
                        <label>Monto ($):</label>
                        <input type="number" step="0.01" value={monto} onChange={(e) => setMonto(e.target.value)} required />
                        <label>Tipo de gasto:</label>
                        <select value={tipoGasto} onChange={(e) => setTipoGasto(e.target.value)}>
                            <option value="negocio">Del negocio</option>
                            <option value="personal">Personal (retiro)</option>
                        </select>
                        <label>Pagar desde:</label>
                        <select value={cuenta} onChange={(e) => setCuenta(e.target.value)}>
                            <option value="Efectivo">Efectivo</option>
                            <option value="Banco">Banco</option>
                        </select>
                        {disponibleActual !== null && (
                            <p style={{
                                fontSize: '0.85rem',
                                margin: '2px 0 8px',
                                color: disponibleActual > 0 ? '#2e7d32' : '#c62828',
                            }}>
                                Disponible en {cuenta}: <strong>{formatCurrency(disponibleActual)}</strong>
                            </p>
                        )}
                        <button type="submit" style={{width: '100%', marginTop: '10px'}}>Guardar Egreso</button>
                    </form>
                    {statusMessage && <p className="status-message">{statusMessage}</p>}
                </div>
                <div className="transaction-history-panel">
                    <h2>Historial de Transacciones</h2>
                    <div className="finance-filters">
                        <div><label>Desde:</label><DatePicker selected={startDate} onChange={date => setStartDate(date)} isClearable placeholderText="Fecha de inicio" dateFormat="dd/MM/yyyy"/></div>
                        <div><label>Hasta:</label><DatePicker selected={endDate} onChange={date => setEndDate(date)} isClearable placeholderText="Fecha de fin" dateFormat="dd/MM/yyyy"/></div>
                        <div><label>Cuenta:</label><select value={cuentaFiltro} onChange={e => setCuentaFiltro(e.target.value)}><option value="">Todas</option><option value="Efectivo">Efectivo</option><option value="Transferencia">Transferencia</option><option value="Tarjeta">Tarjeta</option><option value="Pedidos Ya">Pedidos Ya</option></select></div>
                        <button type="button" onClick={clearFilters} style={{backgroundColor: 'var(--secondary-color)'}}>Limpiar Filtros</button>
                    </div>
                    <div className="table-container">
                        <table>
                            <thead>
                                <tr><th>Fecha</th><th>Descripción</th><th>Detalles del Pedido</th><th>Cuenta</th><th>Monto</th><th>Acciones</th></tr>
                            </thead>
                            <tbody>
                                {historial.length > 0 ? (
                                    historial.map(t => (
                                        <tr key={t.id}>
                                            <td>{new Date(t.fecha).toLocaleString()}</td>
                                            <td>{t.descripcion}</td>
                                            <td>
                                                {t.productos && t.productos.length > 0 ? (
                                                    <div className="transaction-details">
                                                        <ul className="product-list">{t.productos.map((prod, index) => (<li key={index}>{prod.cantidad}x {prod.nombre} {prod.nombre_variacion ? `(${prod.nombre_variacion})` : ''}</li>))}</ul>
                                                        <div className="address-detail">Mz: {t.direccion_mz}, Villa: {t.direccion_villa}</div>
                                                        
                                                        {t.observaciones && (
                                                            <div className="obs-detail" style={{ marginTop: '5px', padding: '4px', backgroundColor: '#fff9c4', borderLeft: '3px solid #fbc02d', fontStyle: 'italic', fontSize: '0.8rem' }}>
                                                                <strong>Nota:</strong> {t.observaciones}
                                                            </div>
                                                        )}
                                                    </div>
                                                ) : (<span>-</span>)}
                                            </td>
                                            <td>{t.cuenta}</td>
                                            <td className={`amount-cell ${t.tipo === 'Ingreso' ? 'income' : 'expense'}`}>{t.tipo === 'Ingreso' ? '+' : '-'} {formatCurrency(t.monto)}</td>
                                            <td className="action-cell">
                                                <button className="edit-btn" onClick={() => handleEdit(t)}>Editar</button>
                                                <button onClick={() => handleDelete(t)}>Eliminar</button>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan="6" style={{ textAlign: 'center' }}>No hay transacciones para mostrar con los filtros actuales.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default FinancePage;
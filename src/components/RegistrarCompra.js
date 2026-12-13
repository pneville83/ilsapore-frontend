import React, { useState } from 'react';
import api from '../services/api';

function RegistrarCompra({ onDone }) {
    const [proveedor, setProveedor] = useState('');
    const [descripcion, setDescripcion] = useState('');
    const [monto, setMonto] = useState('');
    const [tipo, setTipo] = useState('negocio');
    const [metodo, setMetodo] = useState('Efectivo');
    const [mensaje, setMensaje] = useState('');
    const [esError, setEsError] = useState(false);
    const [enviando, setEnviando] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!proveedor.trim() || !monto) {
            setMensaje('Proveedor y monto son obligatorios.');
            setEsError(true);
            return;
        }

        setEnviando(true);
        setMensaje('');
        try {
            const r = await api.crearCompra({
                proveedor,
                descripcion,
                monto: parseFloat(monto),
                tipo,
                metodo_pago: metodo,
            });
            setMensaje(r.data.mensaje);
            setEsError(false);
            setProveedor('');
            setDescripcion('');
            setMonto('');
            if (onDone) onDone();
        } catch (err) {
            setMensaje(err.response?.data?.detail || 'Error al registrar la compra.');
            setEsError(true);
        } finally {
            setEnviando(false);
        }
    };

    return (
        <section className="ui-section">
            <div className="ui-section-head">
                <div>
                    <h2>Compra de insumos</h2>
                    <p>Resta de la caja, no de la ganancia.</p>
                </div>
            </div>
            <div className="ui-section-body">
                <form className="ui-form" onSubmit={handleSubmit}>
                    <div className="ui-field">
                        <label>Proveedor</label>
                        <input
                            className="ui-input"
                            value={proveedor}
                            onChange={(e) => setProveedor(e.target.value)}
                            placeholder="Distribuidora El Queso"
                            required
                        />
                    </div>

                    <div className="ui-field">
                        <label>Descripción</label>
                        <input
                            className="ui-input"
                            value={descripcion}
                            onChange={(e) => setDescripcion(e.target.value)}
                            placeholder="5 kg de queso mozzarella"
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

                    <div className="ui-grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                        <div className="ui-field">
                            <label>Tipo</label>
                            <select className="ui-select" value={tipo} onChange={(e) => setTipo(e.target.value)}>
                                <option value="negocio">Del negocio</option>
                                <option value="personal">Personal</option>
                            </select>
                        </div>
                        <div className="ui-field">
                            <label>Pagar desde</label>
                            <select className="ui-select" value={metodo} onChange={(e) => setMetodo(e.target.value)}>
                                <option value="Efectivo">Efectivo</option>
                                <option value="Banco">Banco</option>
                            </select>
                        </div>
                    </div>

                    <button type="submit" className="ui-btn ui-btn-primary ui-btn-block" disabled={enviando}>
                        {enviando ? 'Guardando...' : 'Registrar compra'}
                    </button>

                    {mensaje && (
                        <p className={`ui-msg ${esError ? 'is-error' : 'is-ok'}`}>{mensaje}</p>
                    )}
                </form>
            </div>
        </section>
    );
}

export default RegistrarCompra;
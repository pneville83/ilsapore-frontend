import React, { useState } from 'react';
import api from '../services/api';

function RegistrarCompra({ onDone }) {
    const [proveedor, setProveedor] = useState('');
    const [descripcion, setDescripcion] = useState('');
    const [monto, setMonto] = useState('');
    const [tipo, setTipo] = useState('negocio');
    const [metodo, setMetodo] = useState('Efectivo');
    const [mensaje, setMensaje] = useState('');
    const [enviando, setEnviando] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!proveedor.trim() || !monto) return alert('Proveedor y monto son obligatorios.');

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
            setProveedor('');
            setDescripcion('');
            setMonto('');
            if (onDone) onDone();
        } catch (err) {
            setMensaje(err.response?.data?.detail || 'Error al registrar la compra.');
        } finally {
            setEnviando(false);
        }
    };

    const inputStyle = {
        width: '100%',
        padding: '8px',
        marginBottom: '8px',
        boxSizing: 'border-box',
    };

    return (
        <div style={{
            marginTop: '24px',
            padding: '16px',
            border: '1px solid #ddd',
            borderRadius: '8px',
            background: '#fafafa',
        }}>
            <h2 style={{ marginTop: 0 }}>Registrar compra de insumos</h2>
            <p style={{ fontSize: '0.85rem', color: '#666', marginTop: 0 }}>
                Resta de la caja (efectivo o banco). No afecta la ganancia del día:
                el costo se reconoce cuando vendes el producto.
            </p>

            <form onSubmit={handleSubmit} style={{ maxWidth: '420px' }}>
                <label>Proveedor:</label>
                <input
                    value={proveedor}
                    onChange={(e) => setProveedor(e.target.value)}
                    placeholder="Ej: Distribuidora El Queso"
                    required
                    style={inputStyle}
                />

                <label>Descripción:</label>
                <input
                    value={descripcion}
                    onChange={(e) => setDescripcion(e.target.value)}
                    placeholder="Ej: 5 kg de queso mozzarella"
                    style={inputStyle}
                />

                <label>Monto ($):</label>
                <input
                    type="number"
                    step="0.01"
                    value={monto}
                    onChange={(e) => setMonto(e.target.value)}
                    required
                    style={inputStyle}
                />

                <label>Tipo de compra:</label>
                <select value={tipo} onChange={(e) => setTipo(e.target.value)} style={inputStyle}>
                    <option value="negocio">Del negocio</option>
                    <option value="personal">Personal</option>
                </select>

                <label>Pagar desde:</label>
                <select value={metodo} onChange={(e) => setMetodo(e.target.value)} style={inputStyle}>
                    <option value="Efectivo">Efectivo</option>
                    <option value="Banco">Banco</option>
                </select>

                <button type="submit" disabled={enviando} style={{ width: '100%', padding: '10px' }}>
                    {enviando ? 'Guardando...' : 'Registrar compra'}
                </button>
            </form>

            {mensaje && <p style={{ marginTop: '10px', fontWeight: 600 }}>{mensaje}</p>}
        </div>
    );
}

export default RegistrarCompra;
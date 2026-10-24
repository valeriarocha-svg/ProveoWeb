import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Anvil, BrickWall, Droplets, Hammer, KeyRound, Leaf, PaintRoller, Snowflake, Sparkles, Truck, WashingMachine, Wrench, Zap,
} from 'lucide-react';
import api from '../services/api';
import SearchForm from '../components/SearchForm';

const PASOS = [
  ['Busca', 'Escribe tu código postal o elige tu zona para ver proveedores cercanos.'],
  ['Solicita', 'Revisa perfiles, servicios y reseñas, y envía tu solicitud con la fecha que necesitas.'],
  ['Califica', 'Coordina por chat, paga en línea y califica el servicio al terminar.'],
];

// Íconos de las categorías (columna categorias.icono).
const ICONOS = {
  droplets: Droplets, zap: Zap, hammer: Hammer, sparkles: Sparkles, leaf: Leaf, 'paint-roller': PaintRoller,
  'key-round': KeyRound, 'brick-wall': BrickWall, snowflake: Snowflake, 'washing-machine': WashingMachine, truck: Truck, anvil: Anvil,
};
const iconFor = (name) => ICONOS[name] || Wrench;

const Home = () => {
  const [categorias, setCategorias] = useState([]);

  useEffect(() => {
    api.get('/catalogos/categorias').then(({ data }) => setCategorias(data)).catch(() => {});
  }, []);

  return (
    <>
      <section className="bg-gradient-to-br from-blue-700 to-indigo-700 text-white">
        <div className="mx-auto max-w-5xl px-4 py-16 text-center sm:py-24">
          <h1 className="text-3xl font-bold sm:text-5xl">Encuentra profesionales de confianza cerca de ti</h1>
          <p className="mx-auto mt-4 max-w-2xl text-blue-100">Plomeros, electricistas, carpinteros y más, calificados por otros clientes de tu zona.</p>
          <div className="mt-8 text-left text-gray-900"><SearchForm /></div>
        </div>
      </section>

      <section className="page">
        <h2 className="text-xl font-bold">Categorías</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {categorias.map((c) => {
            const Icon = iconFor(c.icono);
            return (
              <Link key={c.id} to={`/buscar?categoria_id=${c.id}`} className="card flex flex-col items-center gap-2 p-4 text-center hover:border-blue-300">
                <Icon className="h-6 w-6 text-blue-600" aria-hidden="true" />
                <span className="text-sm font-medium">{c.nombre}</span>
                <span className="text-xs text-gray-500">{c.total_proveedores} proveedores</span>
              </Link>
            );
          })}
        </div>

        <h2 className="mt-12 text-xl font-bold">¿Cómo funciona?</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {PASOS.map(([titulo, texto], i) => (
            <div key={titulo} className="card p-5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-700">{i + 1}</span>
              <h3 className="mt-3 font-semibold">{titulo}</h3>
              <p className="mt-1 text-sm text-gray-600">{texto}</p>
            </div>
          ))}
        </div>

        <div className="card mt-12 flex flex-col items-center justify-between gap-4 p-6 sm:flex-row">
          <div>
            <h2 className="text-lg font-bold">¿Ofreces un servicio?</h2>
            <p className="text-sm text-gray-600">Crea tu perfil gratis y recibe solicitudes de clientes en tu zona.</p>
          </div>
          <Link to="/register" className="btn-primary">Registrarme como proveedor</Link>
        </div>
      </section>
    </>
  );
};

export default Home;

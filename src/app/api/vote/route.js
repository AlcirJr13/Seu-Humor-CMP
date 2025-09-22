// src/app/api/vote/route.js

import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

// Cria a conexão com o Supabase usando as variáveis de ambiente
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

export async function POST(request) {
  try {
    const { mood } = await request.json(); // Pega o humor enviado do frontend

    if (!mood) {
      return NextResponse.json({ error: 'Humor é obrigatório' }, { status: 400 });
    }

    // Insere o dado na tabela 'votos'
    const { data, error } = await supabase
      .from('votos')
      .insert([{ humor: mood }]);

    if (error) {
      throw error;
    }

    return NextResponse.json({ message: 'Voto registrado com sucesso!', data }, { status: 201 });

  } catch (error) {
    console.error("ERRO DETALHADO DA API:", error); // Adicione esta linha
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
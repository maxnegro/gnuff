<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * I prodotti di una lista si ricavano dalle valutazioni: la tabella non è mai stata popolata.
     */
    public function up(): void
    {
        if (DB::table('product_list_product')->exists()) {
            throw new RuntimeException('product_list_product contiene dati: verificarli prima di eliminare la tabella.');
        }

        Schema::drop('product_list_product');
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::create('product_list_product', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_list_id')->constrained('product_lists')->onDelete('cascade');
            $table->foreignId('product_id')->constrained('products')->onDelete('cascade');
            $table->timestamps();
        });
    }
};

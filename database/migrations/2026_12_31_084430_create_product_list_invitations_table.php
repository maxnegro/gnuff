<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Inviti in attesa: accettati o rifiutati, vengono eliminati.
     */
    public function up(): void
    {
        Schema::create('product_list_invitations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_list_id')->constrained('product_lists')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->timestamps();

            $table->unique(['product_list_id', 'user_id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('product_list_invitations');
    }
};

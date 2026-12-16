package digital.joak.cora.spike.diagnostics.data

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase

/**
 * Base de datos local de la prueba técnica (Room, A-07). Solo en el almacenamiento interno de la
 * app; `allowBackup=false` evita que se copie a copias de seguridad.
 */
@Database(
  entities = [SosEventEntity::class, SosStateChangeEntity::class, CaptureSessionEntity::class, CaptureSampleEntity::class],
  version = 1,
  exportSchema = false,
)
abstract class SpikeDatabase : RoomDatabase() {
  abstract fun sosDao(): SosDao
  abstract fun captureDao(): CaptureDao

  companion object {
    private const val NAME = "cora_spike.db"

    @Volatile
    private var instance: SpikeDatabase? = null

    fun get(context: Context): SpikeDatabase = instance ?: synchronized(this) {
      instance ?: Room.databaseBuilder(context.applicationContext, SpikeDatabase::class.java, NAME)
        .build()
        .also { instance = it }
    }
  }
}
